from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response, UploadFile, File
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorGridFSBucket
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import httpx
import base64
from emergentintegrations.llm.chat import LlmChat, UserMessage
import io
from PyPDF2 import PdfReader
import pytesseract
from pdf2image import convert_from_bytes
import openai
import json
import bcrypt
import aiosmtplib
from email.message import EmailMessage
import secrets

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# GridFS bucket for large files (PDFs, images, etc.)
fs_bucket = AsyncIOMotorGridFSBucket(db)

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# EMERGENT AUTH HELPER
async def get_current_user(request: Request):
    # Try cookie first, then Authorization header
    session_token = request.cookies.get("session_token")
    if not session_token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            session_token = auth_header.split(" ")[1]
    
    if not session_token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    # Get session from DB
    session = await db.user_sessions.find_one({"session_token": session_token}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=401, detail="Invalid session")
    
    # Check expiry (handle timezone-naive datetimes)
    expires_at = session["expires_at"]
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Session expired")
    
    # Get user
    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    
    return user

# ============= MODELS =============
class SessionDataResponse(BaseModel):
    id: str
    email: str
    name: str
    picture: Optional[str] = None
    session_token: str

class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    password_hash: Optional[str] = None
    auth_provider: str = "google"  # google or email
    email_verified: bool = False
    verification_token: Optional[str] = None
    reset_token: Optional[str] = None
    reset_token_expires: Optional[datetime] = None
    created_at: datetime

class UserRegister(BaseModel):
    email: EmailStr
    password: str
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class PasswordResetRequest(BaseModel):
    email: EmailStr

class PasswordReset(BaseModel):
    token: str
    new_password: str

class Project(BaseModel):
    project_id: str
    user_id: str
    name: str
    model: str
    year: int
    vin: str
    purchase_price: Optional[float] = 0.0
    current_value: Optional[float] = 0.0
    manual_url: Optional[str] = None
    manual_filename: Optional[str] = None
    manual_content: Optional[str] = None
    progress_percentage: Optional[float] = 0.0
    photos: Optional[List[str]] = []
    created_at: datetime
    updated_at: datetime

class ProjectCreate(BaseModel):
    name: str
    model: str
    year: int
    vin: str
    purchase_price: Optional[float] = 0.0
    current_value: Optional[float] = 0.0
    photos: Optional[List[str]] = []

class Part(BaseModel):
    part_id: str
    project_id: str
    user_id: str
    name: str
    oem_number: Optional[str] = None
    condition: str = "good"  # good, renovate, replace
    status: str = "removed"  # removed, stored, renovated, installed
    location: Optional[str] = None
    notes: Optional[str] = None
    qr_code: str
    photos: Optional[List[str]] = []
    created_at: datetime
    updated_at: datetime

class PartCreate(BaseModel):
    project_id: str
    name: str
    oem_number: Optional[str] = None
    condition: Optional[str] = "good"
    status: Optional[str] = "removed"
    location: Optional[str] = None
    notes: Optional[str] = None
    photos: Optional[List[str]] = []

class Log(BaseModel):
    log_id: str
    project_id: str
    part_id: Optional[str] = None
    user_id: str
    log_type: str  # "disassembly" or "assembly"
    action: str
    details: str
    photos: Optional[List[str]] = []
    timestamp: datetime

class LogCreate(BaseModel):
    project_id: str
    part_id: Optional[str] = None
    log_type: str
    action: str
    details: str
    photos: Optional[List[str]] = []

class ChatMessage(BaseModel):
    message_id: str
    user_id: str
    project_id: Optional[str] = None
    role: str  # "user" or "assistant"
    content: str
    timestamp: datetime

class ChatRequest(BaseModel):
    message: str
    project_id: Optional[str] = None

class ManualUpload(BaseModel):
    project_id: str
    filename: str
    content: str  # base64 encoded

# ============= EMAIL HELPERS =============
async def send_email(to_email: str, subject: str, body_html: str):
    """Send email using SMTP"""
    try:
        message = EmailMessage()
        message["From"] = f"{os.environ['SMTP_FROM_NAME']} <{os.environ['SMTP_FROM_EMAIL']}>"
        message["To"] = to_email
        message["Subject"] = subject
        message.set_content(body_html, subtype="html")
        
        await aiosmtplib.send(
            message,
            hostname=os.environ['SMTP_HOST'],
            port=int(os.environ['SMTP_PORT']),
            username=os.environ['SMTP_USERNAME'],
            password=os.environ['SMTP_PASSWORD'],
            use_tls=True
        )
        logging.info(f"Email sent successfully to {to_email}")
        return True
    except Exception as e:
        logging.error(f"Failed to send email: {str(e)}")
        return False

def hash_password(password: str) -> str:
    """Hash password using bcrypt"""
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password.encode('utf-8'), salt)
    return hashed.decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    """Verify password against hash"""
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def generate_verification_token() -> str:
    """Generate a secure random token"""
    return secrets.token_urlsafe(32)

# ============= AUTH ENDPOINTS =============
@api_router.post("/auth/session")
async def create_session(request: Request, response: Response):
    """Exchange session_id for user data and session_token"""
    session_id = request.headers.get("X-Session-ID")
    if not session_id:
        raise HTTPException(status_code=400, detail="X-Session-ID header required")
    
    # Call Emergent Auth API
    async with httpx.AsyncClient() as client:
        try:
            auth_response = await client.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": session_id}
            )
            auth_response.raise_for_status()
            user_data = auth_response.json()
        except Exception as e:
            raise HTTPException(status_code=401, detail=f"Auth failed: {str(e)}")
    
    # Create session data response using all fields from user_data
    session_data = SessionDataResponse(**user_data)
    
    # Check if user exists
    existing_user = await db.users.find_one({"email": session_data.email}, {"_id": 0})
    
    if not existing_user:
        # Create new user
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        await db.users.insert_one({
            "user_id": user_id,
            "email": session_data.email,
            "name": session_data.name,
            "picture": session_data.picture,
            "auth_provider": "google",
            "email_verified": True,  # Google already verified
            "password_hash": None,
            "verification_token": None,
            "created_at": datetime.now(timezone.utc)
        })
    else:
        user_id = existing_user["user_id"]
    
    # Store session
    expires_at = datetime.now(timezone.utc) + timedelta(days=7)
    await db.user_sessions.insert_one({
        "user_id": user_id,
        "session_token": session_data.session_token,
        "expires_at": expires_at,
        "created_at": datetime.now(timezone.utc)
    })
    
    # Set httpOnly cookie
    response.set_cookie(
        key="session_token",
        value=session_data.session_token,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
        max_age=7*24*60*60
    )
    
    return {"user_id": user_id, "email": session_data.email, "name": session_data.name}

@api_router.get("/auth/me")
async def get_me(user = Depends(get_current_user)):
    return user

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    session_token = request.cookies.get("session_token")
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    
    response.delete_cookie("session_token")
    return {"message": "Logged out successfully"}


@api_router.post("/auth/register")
async def register_user(user_data: UserRegister, response: Response):
    """Register a new user with email and password"""
    try:
        # Validate password strength
        if len(user_data.password) < 8:
            raise HTTPException(status_code=400, detail="Password must be at least 8 characters long")
        
        # Check if user already exists
        existing_user = await db.users.find_one({"email": user_data.email.lower()}, {"_id": 0})
        if existing_user:
            raise HTTPException(status_code=400, detail="Email already registered")
        
        # Create user
        user_id = f"user_{uuid.uuid4().hex[:12]}"
        password_hash = hash_password(user_data.password)
        verification_token = generate_verification_token()
        
        new_user = {
            "user_id": user_id,
            "email": user_data.email.lower(),
            "name": user_data.name,
            "password_hash": password_hash,
            "auth_provider": "email",
            "email_verified": False,
            "verification_token": verification_token,
            "picture": None,
            "created_at": datetime.now(timezone.utc)
        }
        
        await db.users.insert_one(new_user)
        
        # Send verification email
        app_url = os.environ.get('EXPO_PUBLIC_BACKEND_URL', 'http://localhost:3000')
        verification_link = f"{app_url}/verify-email?token={verification_token}"
        
        email_body = f"""
        <html>
        <body style="font-family: Arial, sans-serif; padding: 20px; background-color: #f5f5f5;">
            <div style="max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                <h1 style="color: #2563eb; margin-bottom: 20px;">Welcome to Classic Car Restoration Manager!</h1>
                <p style="font-size: 16px; line-height: 1.6; color: #333;">Hi {user_data.name},</p>
                <p style="font-size: 16px; line-height: 1.6; color: #333;">
                    Thank you for registering! Please verify your email address by clicking the button below:
                </p>
                <div style="text-align: center; margin: 30px 0;">
                    <a href="{verification_link}" 
                       style="display: inline-block; padding: 15px 30px; background-color: #2563eb; color: white; text-decoration: none; border-radius: 5px; font-weight: bold;">
                        Verify Email Address
                    </a>
                </div>
                <p style="font-size: 14px; color: #666;">
                    Or copy and paste this link into your browser:<br>
                    <a href="{verification_link}" style="color: #2563eb;">{verification_link}</a>
                </p>
                <p style="font-size: 14px; color: #666; margin-top: 30px;">
                    If you didn't create an account, please ignore this email.
                </p>
            </div>
        </body>
        </html>
        """
        
        await send_email(user_data.email, "Verify Your Email - Classic Car Restoration Manager", email_body)
        
        # Create session (allow login before verification)
        session_token = secrets.token_urlsafe(32)
        expires_at = datetime.now(timezone.utc) + timedelta(days=7)
        await db.user_sessions.insert_one({
            "user_id": user_id,
            "session_token": session_token,
            "expires_at": expires_at,
            "created_at": datetime.now(timezone.utc)
        })
        
        # Set httpOnly cookie
        response.set_cookie(
            key="session_token",
            value=session_token,
            httponly=True,
            secure=True,
            samesite="none",
            path="/",
            max_age=7*24*60*60
        )
        
        return {
            "user_id": user_id,
            "email": user_data.email,
            "name": user_data.name,
            "message": "Registration successful! Please check your email to verify your account."
        }
    
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Registration error: {str(e)}")
        raise HTTPException(status_code=500, detail="Registration failed")

@api_router.post("/auth/login")
async def login_user(credentials: UserLogin, response: Response):
    """Login with email and password"""
    try:
        # Find user
        user = await db.users.find_one({"email": credentials.email.lower()}, {"_id": 0})
        if not user or user.get("auth_provider") != "email":
            raise HTTPException(status_code=401, detail="Invalid email or password")
        
        # Verify password
        if not verify_password(credentials.password, user["password_hash"]):
            raise HTTPException(status_code=401, detail="Invalid email or password")
        
        # Create session
        session_token = secrets.token_urlsafe(32)
        expires_at = datetime.now(timezone.utc) + timedelta(days=7)
        await db.user_sessions.insert_one({
            "user_id": user["user_id"],
            "session_token": session_token,
            "expires_at": expires_at,
            "created_at": datetime.now(timezone.utc)
        })
        
        # Set httpOnly cookie
        response.set_cookie(
            key="session_token",
            value=session_token,
            httponly=True,
            secure=True,
            samesite="none",
            path="/",
            max_age=7*24*60*60
        )
        
        return {
            "user_id": user["user_id"],
            "email": user["email"],
            "name": user["name"],
            "email_verified": user.get("email_verified", False)
        }
    
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Login error: {str(e)}")
        raise HTTPException(status_code=500, detail="Login failed")

@api_router.post("/auth/request-password-reset")
async def request_password_reset(request_data: PasswordResetRequest):
    """Request a password reset email"""
    try:
        user = await db.users.find_one({"email": request_data.email.lower()}, {"_id": 0})
        
        # Don't reveal if email exists or not (security best practice)
        if not user or user.get("auth_provider") != "email":
            return {"message": "If that email is registered, you will receive a password reset link."}
        
        # Generate reset token
        reset_token = generate_verification_token()
        reset_token_expires = datetime.now(timezone.utc) + timedelta(hours=1)
        
        # Store reset token
        await db.users.update_one(
            {"email": request_data.email.lower()},
            {"$set": {
                "reset_token": reset_token,
                "reset_token_expires": reset_token_expires
            }}
        )
        
        # Send reset email
        app_url = os.environ.get('EXPO_PUBLIC_BACKEND_URL', 'http://localhost:3000')
        reset_link = f"{app_url}/reset-password?token={reset_token}"
        
        email_body = f"""
        <html>
        <body style="font-family: Arial, sans-serif; padding: 20px; background-color: #f5f5f5;">
            <div style="max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
                <h1 style="color: #2563eb; margin-bottom: 20px;">Reset Your Password</h1>
                <p style="font-size: 16px; line-height: 1.6; color: #333;">Hi {user["name"]},</p>
                <p style="font-size: 16px; line-height: 1.6; color: #333;">
                    We received a request to reset your password. Click the button below to create a new password:
                </p>
                <div style="text-align: center; margin: 30px 0;">
                    <a href="{reset_link}" 
                       style="display: inline-block; padding: 15px 30px; background-color: #2563eb; color: white; text-decoration: none; border-radius: 5px; font-weight: bold;">
                        Reset Password
                    </a>
                </div>
                <p style="font-size: 14px; color: #666;">
                    Or copy and paste this link into your browser:<br>
                    <a href="{reset_link}" style="color: #2563eb;">{reset_link}</a>
                </p>
                <p style="font-size: 14px; color: #ef4444; margin-top: 30px;">
                    This link will expire in 1 hour.
                </p>
                <p style="font-size: 14px; color: #666;">
                    If you didn't request a password reset, please ignore this email. Your password will remain unchanged.
                </p>
            </div>
        </body>
        </html>
        """
        
        await send_email(user["email"], "Reset Your Password - Classic Car Restoration Manager", email_body)
        
        return {"message": "If that email is registered, you will receive a password reset link."}
    
    except Exception as e:
        logging.error(f"Password reset request error: {str(e)}")
        # Don't reveal errors to user
        return {"message": "If that email is registered, you will receive a password reset link."}

@api_router.post("/auth/reset-password")
async def reset_password(reset_data: PasswordReset):
    """Reset password with token"""
    try:
        # Validate password strength
        if len(reset_data.new_password) < 8:
            raise HTTPException(status_code=400, detail="Password must be at least 8 characters long")
        
        # Find user with valid token
        user = await db.users.find_one({
            "reset_token": reset_data.token,
            "reset_token_expires": {"$gt": datetime.now(timezone.utc)}
        }, {"_id": 0})
        
        if not user:
            raise HTTPException(status_code=400, detail="Invalid or expired reset token")
        
        # Update password and clear reset token
        new_password_hash = hash_password(reset_data.new_password)
        await db.users.update_one(
            {"user_id": user["user_id"]},
            {"$set": {
                "password_hash": new_password_hash,
                "reset_token": None,
                "reset_token_expires": None
            }}
        )
        
        # Invalidate all existing sessions for security
        await db.user_sessions.delete_many({"user_id": user["user_id"]})
        
        return {"message": "Password reset successfully. Please log in with your new password."}
    
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Password reset error: {str(e)}")
        raise HTTPException(status_code=500, detail="Password reset failed")

@api_router.get("/auth/verify-email")
async def verify_email(token: str):
    """Verify email address"""
    try:
        user = await db.users.find_one({"verification_token": token}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=400, detail="Invalid verification token")
        
        # Update user as verified
        await db.users.update_one(
            {"user_id": user["user_id"]},
            {"$set": {
                "email_verified": True,
                "verification_token": None
            }}
        )
        
        return {"message": "Email verified successfully!"}
    
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Email verification error: {str(e)}")
        raise HTTPException(status_code=500, detail="Verification failed")


# ============= PROJECT ENDPOINTS =============
@api_router.get("/projects", response_model=List[Project])
async def get_projects(user = Depends(get_current_user)):
    projects = await db.projects.find({"user_id": user["user_id"]}, {"_id": 0}).to_list(1000)
    return projects

@api_router.post("/projects", response_model=Project)
async def create_project(project_data: ProjectCreate, user = Depends(get_current_user)):
    project_id = f"project_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    
    project = Project(
        project_id=project_id,
        user_id=user["user_id"],
        name=project_data.name,
        model=project_data.model,
        year=project_data.year,
        vin=project_data.vin,
        purchase_price=project_data.purchase_price or 0.0,
        current_value=project_data.current_value or 0.0,
        photos=project_data.photos or [],
        manual_url=None,
        manual_filename=None,
        manual_content=None,
        progress_percentage=0.0,
        created_at=now,
        updated_at=now
    )
    
    await db.projects.insert_one(project.dict())
    return project

@api_router.get("/projects/{project_id}", response_model=Project)
async def get_project(project_id: str, user = Depends(get_current_user)):
    project = await db.projects.find_one({"project_id": project_id, "user_id": user["user_id"]}, {"_id": 0})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project

@api_router.post("/projects/{project_id}/manual")
async def upload_manual(project_id: str, manual_data: ManualUpload, user = Depends(get_current_user)):
    # Verify project belongs to user
    project = await db.projects.find_one({"project_id": project_id, "user_id": user["user_id"]}, {"_id": 0})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    
    try:
        # Decode base64 content
        if manual_data.content.startswith('data:'):
            base64_content = manual_data.content.split(',')[1]
        else:
            base64_content = manual_data.content
        
        pdf_bytes = base64.b64decode(base64_content)
        
        # Extract text from PDF for AI context
        extracted_text = ""
        try:
            pdf_reader = PdfReader(io.BytesIO(pdf_bytes))
            total_pages = len(pdf_reader.pages)
            
            # Try regular text extraction first
            for page_num in range(min(10, total_pages)):  # Sample first 10 pages
                page = pdf_reader.pages[page_num]
                page_text = page.extract_text()
                if page_text and len(page_text.strip()) > 50:  # If we get meaningful text
                    extracted_text += page_text + "\n"
            
            # If no meaningful text found, it's a scanned PDF - use OCR
            if len(extracted_text.strip()) < 100:
                logging.info(f"PDF appears to be scanned images. Using OCR to extract text from {total_pages} pages...")
                extracted_text = ""
                
                # Convert PDF pages to images and OCR them
                # Process first 20 pages for OCR (can be slow)
                images = convert_from_bytes(pdf_bytes, first_page=1, last_page=min(20, total_pages))
                
                for i, image in enumerate(images):
                    logging.info(f"OCR processing page {i+1}/{len(images)}...")
                    page_text = pytesseract.image_to_string(image)
                    extracted_text += f"\n--- Page {i+1} ---\n{page_text}\n"
                
                logging.info(f"OCR completed. Extracted {len(extracted_text)} characters from {len(images)} pages")
            else:
                # Continue extracting text from remaining pages
                for page_num in range(10, min(50, total_pages)):
                    page = pdf_reader.pages[page_num]
                    extracted_text += page.extract_text() + "\n"
            
            # Limit text to ~100KB for MongoDB storage
            if len(extracted_text) > 100000:
                extracted_text = extracted_text[:100000] + "\n... [Manual content truncated for storage - first 20 pages extracted]"
            
            logging.info(f"Final extraction: {len(extracted_text)} characters from PDF with {total_pages} pages")
        except Exception as e:
            logging.error(f"Error extracting text from PDF: {str(e)}")
            extracted_text = f"[PDF processing error: {str(e)}. Manual uploaded but text not available for AI.]"
        
        # Upload full PDF to GridFS for future reference
        file_id = await fs_bucket.upload_from_stream(
            manual_data.filename,
            io.BytesIO(pdf_bytes),
            metadata={
                "project_id": project_id,
                "user_id": user["user_id"],
                "content_type": "application/pdf",
                "uploaded_at": datetime.now(timezone.utc)
            }
        )
        
        # Update project with GridFS file reference AND extracted text
        await db.projects.update_one(
            {"project_id": project_id},
            {"$set": {
                "manual_url": str(file_id),  # GridFS file ID
                "manual_filename": manual_data.filename,
                "manual_content": extracted_text,  # Extracted text for AI
                "updated_at": datetime.now(timezone.utc)
            }}
        )
        
        logging.info(f"Manual uploaded to GridFS: {manual_data.filename} (file_id: {file_id})")
        return {
            "message": "Manual uploaded successfully", 
            "filename": manual_data.filename, 
            "file_id": str(file_id),
            "pages_extracted": len(pdf_reader.pages) if 'pdf_reader' in locals() else 0
        }
    
    except Exception as e:
        logging.error(f"Error uploading manual: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to upload manual: {str(e)}")

# ============= PARTS ENDPOINTS =============
@api_router.get("/parts", response_model=List[Part])
async def get_parts(project_id: Optional[str] = None, user = Depends(get_current_user)):
    query = {"user_id": user["user_id"]}
    if project_id:
        query["project_id"] = project_id
    
    parts = await db.parts.find(query, {"_id": 0}).to_list(1000)
    return parts

@api_router.post("/parts", response_model=Part)
async def create_part(part_data: PartCreate, user = Depends(get_current_user)):
    # Verify project belongs to user
    project = await db.projects.find_one({"project_id": part_data.project_id, "user_id": user["user_id"]}, {"_id": 0})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    
    part_id = f"part_{uuid.uuid4().hex[:12]}"
    qr_code = f"QR_{uuid.uuid4().hex[:8].upper()}"
    now = datetime.now(timezone.utc)
    
    part = Part(
        part_id=part_id,
        project_id=part_data.project_id,
        user_id=user["user_id"],
        name=part_data.name,
        oem_number=part_data.oem_number,
        condition=part_data.condition or "good",
        status=part_data.status or "removed",
        location=part_data.location,
        notes=part_data.notes,
        qr_code=qr_code,
        photos=part_data.photos or [],
        created_at=now,
        updated_at=now
    )
    
    await db.parts.insert_one(part.dict())
    return part

@api_router.get("/parts/qr/{qr_code}", response_model=Part)
async def get_part_by_qr(qr_code: str, user = Depends(get_current_user)):
    part = await db.parts.find_one({"qr_code": qr_code, "user_id": user["user_id"]}, {"_id": 0})
    if not part:
        raise HTTPException(status_code=404, detail="Part not found")
    return part

@api_router.put("/parts/{part_id}", response_model=Part)
async def update_part(part_id: str, updates: dict, user = Depends(get_current_user)):
    part = await db.parts.find_one({"part_id": part_id, "user_id": user["user_id"]}, {"_id": 0})
    if not part:
        raise HTTPException(status_code=404, detail="Part not found")
    
    updates["updated_at"] = datetime.now(timezone.utc)
    await db.parts.update_one({"part_id": part_id}, {"$set": updates})
    
    updated_part = await db.parts.find_one({"part_id": part_id}, {"_id": 0})
    return updated_part

@api_router.delete("/parts/{part_id}")
async def delete_part(part_id: str, user = Depends(get_current_user)):
    part = await db.parts.find_one({"part_id": part_id, "user_id": user["user_id"]}, {"_id": 0})
    if not part:
        raise HTTPException(status_code=404, detail="Part not found")
    
    await db.parts.delete_one({"part_id": part_id})
    return {"message": "Part deleted successfully"}

# ============= LOGS ENDPOINTS =============
@api_router.get("/logs", response_model=List[Log])
async def get_logs(project_id: Optional[str] = None, user = Depends(get_current_user)):
    query = {"user_id": user["user_id"]}
    if project_id:
        query["project_id"] = project_id
    
    logs = await db.logs.find(query, {"_id": 0}).sort("timestamp", -1).to_list(1000)
    return logs

@api_router.post("/logs", response_model=Log)
async def create_log(log_data: LogCreate, user = Depends(get_current_user)):
    # Verify project belongs to user
    project = await db.projects.find_one({"project_id": log_data.project_id, "user_id": user["user_id"]}, {"_id": 0})
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    
    log_id = f"log_{uuid.uuid4().hex[:12]}"
    
    log = Log(
        log_id=log_id,
        project_id=log_data.project_id,
        part_id=log_data.part_id,
        user_id=user["user_id"],
        log_type=log_data.log_type,
        action=log_data.action,
        details=log_data.details,
        photos=log_data.photos or [],
        timestamp=datetime.now(timezone.utc)
    )
    
    await db.logs.insert_one(log.dict())
    return log

# ============= CHAT ENDPOINTS =============
@api_router.post("/chat")
async def chat_with_assistant(chat_req: ChatRequest, user = Depends(get_current_user)):
    """Chat with the AI restoration assistant with function calling support"""
    try:
        # Store user message
        user_msg_id = f"msg_{uuid.uuid4().hex[:12]}"
        user_msg = ChatMessage(
            message_id=user_msg_id,
            user_id=user["user_id"],
            project_id=chat_req.project_id,
            role="user",
            content=chat_req.message,
            timestamp=datetime.now(timezone.utc)
        )
        await db.chat_messages.insert_one(user_msg.dict())
        
        # Get context
        projects = await db.projects.find({"user_id": user["user_id"]}, {"_id": 0}).to_list(10)
        recent_messages = await db.chat_messages.find(
            {"user_id": user["user_id"]},
            {"_id": 0}
        ).sort("timestamp", -1).limit(10).to_list(10)
        
        # If project-specific, get project details and manual
        project_context = ""
        parts_logged_context = ""
        if chat_req.project_id:
            project = await db.projects.find_one({"project_id": chat_req.project_id}, {"_id": 0})
            if project:
                project_context = f"\n=== CURRENT PROJECT ===\n"
                project_context += f"Project: {project['name']}\n"
                project_context += f"Vehicle: {project['year']} {project['model']}\n"
                project_context += f"VIN: {project['vin']}\n"
                project_context += f"Progress: {project.get('progress_percentage', 0)}%\n"
                project_context += f"Description: {project.get('description', 'N/A')}\n"
                
                # Get all parts for this project
                parts = await db.parts.find({"project_id": chat_req.project_id}, {"_id": 0}).to_list(1000)
                if parts:
                    parts_logged_context = f"\n=== PARTS ALREADY LOGGED ({len(parts)} parts) ===\n"
                    for part in parts:
                        parts_logged_context += f"- {part['name']}"
                        if part.get('oem_number'):
                            parts_logged_context += f" (OEM: {part['oem_number']})"
                        parts_logged_context += f" - Status: {part.get('status', 'unknown')}, Condition: {part.get('condition', 'unknown')}"
                        if part.get('location'):
                            parts_logged_context += f", Location: {part['location']}"
                        if part.get('notes'):
                            parts_logged_context += f", Notes: {part['notes']}"
                        parts_logged_context += f"\n"
                    parts_logged_context += "=== END OF LOGGED PARTS ===\n"
                else:
                    parts_logged_context = "\n[No parts logged yet in this project]\n"
                
                # If manual text is available, include it in context
                if project.get('manual_content') and len(project.get('manual_content', '')) > 100:
                    manual_text = project.get('manual_content', '')
                    project_context += f"\n=== PARTS MANUAL: {project.get('manual_filename')} ===\n"
                    project_context += f"{manual_text[:15000]}\n"
                    project_context += "=== END OF MANUAL EXCERPT ===\n\n"
                    project_context += "You have access to the parts manual above. Reference specific OEM numbers and procedures.\n"
        
        # Build context
        context = f"User: {user['name']}\n"
        if projects:
            context += "\nUser's restoration projects:\n"
            for proj in projects:
                context += f"- {proj['name']}: {proj['year']} {proj['model']} (Progress: {proj.get('progress_percentage', 0)}%)\n"
        
        context += project_context
        context += parts_logged_context
        
        # System message
        system_message = f"""You are an expert classic car restoration assistant with deep knowledge of vintage automobiles, especially classic British sports cars.

CRITICAL INSTRUCTION - ALWAYS START BY REVIEWING CONTEXT:
Before answering ANY question, you MUST:
1. Review the project status and what parts have already been logged
2. Understand what's been done so far based on the logged parts
3. Consider the logical restoration sequence
4. Suggest next steps based on current progress

{context}

Previous conversation (most recent first):
{chr(10).join([f'{msg["role"]}: {msg["content"]}' for msg in reversed(recent_messages[-5:])])}

YOUR CORE RESPONSIBILITIES:

1. **PROJECT AWARENESS**: You now have full context of:
   - Project details (vehicle, year, model)
   - ALL parts already logged (see above)
   - Manual content for OEM reference
   - Conversation history

2. **INTELLIGENT GUIDANCE**:
   - When asked "what's next?" or similar questions, REVIEW the logged parts above
   - Suggest logical next steps based on what's already been removed/logged
   - Consider typical restoration sequences (e.g., remove body panels before frame work)
   - Reference the manual for specific procedures

3. **AUTOMATIC PART LOGGING**:
   When user says they've removed/completed a part (phrases like "I've removed", "done with", "log it", "create entry"):
   
   Output EXACTLY this format on a new line:
   LOG_PART: [Part Name], [OEM Number], [condition]
   
   Example:
   User: "I've removed the front bumper, log it"
   Your response:
   "LOG_PART: Front Bumper, BD.1234, good
   
   Excellent! I've logged the front bumper (OEM: BD.1234). Looking at what you've already removed:
   - Rear Bumper (renovate)
   - Headlamp (good)
   
   Based on typical restoration flow, I recommend removing the front grille assembly next (OEM: BD.2345). This will give you access to the radiator for inspection."

4. **CONTEXT-AWARE RESPONSES**:
   - ALWAYS reference what's been done when suggesting next steps
   - Don't suggest removing parts that are already logged
   - Provide logical sequences based on current progress
   - Use the manual to provide specific OEM numbers

PART LOGGING RULES:
- Always include LOG_PART: line when user wants to log something
- Get OEM number from the manual text if available
- Condition: good, renovate, or replace
- Format: LOG_PART: name, oem, condition
- Then provide context-aware confirmation and next steps

Be proactive, intelligent, and ALWAYS demonstrate awareness of project progress!
"""
        
        # Call LLM (use emergentintegrations - doesn't support function calling yet)
        # For now, use smart prompting to make AI suggest structured responses
        chat = LlmChat(
            api_key=os.environ['EMERGENT_LLM_KEY'],
            session_id=user["user_id"],
            system_message=system_message
        ).with_model("openai", "gpt-4o-mini")
        
        user_message = UserMessage(text=chat_req.message)
        assistant_response = await chat.send_message(user_message)
        
        # Parse AI response for structured part logging intent
        # If AI suggests logging a part, it will format response as:
        # LOG_PART: {name}, {oem}, {condition}
        if "LOG_PART:" in assistant_response:
            try:
                # Extract part info from AI response
                lines = assistant_response.split('\n')
                for line in lines:
                    if line.startswith("LOG_PART:"):
                        part_info = line.replace("LOG_PART:", "").strip()
                        parts_list = part_info.split(',')
                        
                        if len(parts_list) >= 2:
                            part_name = parts_list[0].strip()
                            oem_number = parts_list[1].strip() if len(parts_list) > 1 else None
                            condition = parts_list[2].strip().lower() if len(parts_list) > 2 else "good"
                            
                            # Create the part
                            part_id = f"part_{uuid.uuid4().hex[:12]}"
                            qr_code = f"QR_{uuid.uuid4().hex[:8].upper()}"
                            now = datetime.now(timezone.utc)
                            
                            part = Part(
                                part_id=part_id,
                                project_id=chat_req.project_id,
                                user_id=user["user_id"],
                                name=part_name,
                                oem_number=oem_number,
                                condition=condition if condition in ['good', 'renovate', 'replace'] else 'good',
                                status="removed",
                                location=None,
                                notes=None,
                                qr_code=qr_code,
                                photos=[],
                                created_at=now,
                                updated_at=now
                            )
                            
                            await db.parts.insert_one(part.dict())
                            
                            # Update response to confirm
                            assistant_response = assistant_response.replace(
                                line,
                                f"✅ **Part Logged Successfully!**\n\n{part_name}\n- OEM: {oem_number}\n- QR Code: {qr_code}\n- Condition: {condition.upper()}\n\nThe part is now in your inventory. Add a photo and storage location by clicking on it!"
                            )
            except Exception as e:
                logging.error(f"Error auto-logging part: {str(e)}")
        
        # Store assistant message
        assistant_msg_id = f"msg_{uuid.uuid4().hex[:12]}"
        assistant_msg = ChatMessage(
            message_id=assistant_msg_id,
            user_id=user["user_id"],
            project_id=chat_req.project_id,
            role="assistant",
            content=assistant_response,
            timestamp=datetime.now(timezone.utc)
        )
        await db.chat_messages.insert_one(assistant_msg.dict())
        
        return {
            "response": assistant_response,
            "message_id": assistant_msg_id
        }
    
    except Exception as e:
        import traceback
        error_details = traceback.format_exc()
        logging.error(f"Chat error: {str(e)}\n{error_details}")
        print(f"CHAT ERROR: {str(e)}\n{error_details}")
        raise HTTPException(status_code=500, detail=f"Chat error: {str(e)}")

@api_router.get("/chat/history", response_model=List[ChatMessage])
async def get_chat_history(project_id: Optional[str] = None, limit: int = 50, user = Depends(get_current_user)):
    query = {"user_id": user["user_id"]}
    if project_id:
        query["project_id"] = project_id
    
    messages = await db.chat_messages.find(query, {"_id": 0}).sort("timestamp", -1).limit(limit).to_list(limit)
    return list(reversed(messages))

# ============= ROOT ENDPOINT =============
@api_router.get("/")
async def root():
    return {"message": "Jaguar E-Type Restoration Manager API"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
