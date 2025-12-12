from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response, UploadFile, File
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorGridFSBucket
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import httpx
import base64
from emergentintegrations.llm.chat import LlmChat, UserMessage
import io
from PyPDF2 import PdfReader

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
    created_at: datetime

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
            # Extract text from first 50 pages (or all pages if less)
            max_pages = min(50, len(pdf_reader.pages))
            for page_num in range(max_pages):
                page = pdf_reader.pages[page_num]
                extracted_text += page.extract_text() + "\\n"
            
            # Limit text to ~100KB for MongoDB storage
            if len(extracted_text) > 100000:
                extracted_text = extracted_text[:100000] + "\\n... [Manual content truncated for storage]"
            
            logging.info(f"Extracted {len(extracted_text)} characters from PDF with {len(pdf_reader.pages)} pages")
        except Exception as e:
            logging.error(f"Error extracting text from PDF: {str(e)}")
            extracted_text = "[PDF text extraction failed - AI will work without manual text]"
        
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
    """Chat with the AI restoration assistant"""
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
        
        # Get context: user's projects and recent messages
        projects = await db.projects.find({"user_id": user["user_id"]}, {"_id": 0}).to_list(10)
        recent_messages = await db.chat_messages.find(
            {"user_id": user["user_id"]},
            {"_id": 0}
        ).sort("timestamp", -1).limit(10).to_list(10)
        
        # If project-specific, get project details and manual
        project_context = ""
        manual_excerpt = ""
        if chat_req.project_id:
            project = await db.projects.find_one({"project_id": chat_req.project_id}, {"_id": 0})
            if project:
                project_context = f"\nCurrent Project: {project['name']} - {project['year']} {project['model']} (VIN: {project['vin']})\n"
                
                # If manual exists in GridFS, retrieve first part for context
                if project.get('manual_filename') and project.get('manual_url') and project.get('manual_url') != 'manual_' + chat_req.project_id:
                    try:
                        # Get manual from GridFS
                        from bson import ObjectId
                        file_id = ObjectId(project['manual_url'])
                        
                        # Read the file (limit to first 50KB for AI context)
                        grid_out = await fs_bucket.open_download_stream(file_id)
                        _manual_bytes = await grid_out.read(50000)  # First 50KB
                        
                        # TODO: Extract text from PDF bytes for AI context
                        # For now, just indicate manual is available
                        manual_excerpt = f"\n[Parts Manual Available: {project.get('manual_filename')}]\n"
                        manual_excerpt += "The user has uploaded the official parts manual. Use this knowledge to guide them through the restoration process.\n"
                        
                    except Exception as e:
                        logging.error(f"Error reading manual from GridFS: {str(e)}")
                        manual_excerpt = f"\n[Manual file uploaded: {project.get('manual_filename')} but content not accessible]\n"
                
                project_context += manual_excerpt
        
        # Build context
        context = f"User: {user['name']}\n"
        if projects:
            context += "\nUser's restoration projects:\n"
            for proj in projects:
                context += f"- {proj['name']}: {proj['year']} {proj['model']} (Progress: {proj.get('progress_percentage', 0)}%)\n"
        
        context += project_context
        
        # System message for the AI assistant
        system_message = f"""You are an expert classic car restoration assistant specializing in Jaguar E-Types and vintage vehicles.

Your role:
- Guide users through restoration projects step-by-step
- Reference the official parts manual when available
- Help log parts with photos, condition assessment, and QR codes
- Provide detailed disassembly/assembly instructions
- Recommend whether parts should be replaced, renovated, or are in good condition
- Suggest storage locations and organization strategies
- Track restoration progress

{context}

Previous conversation:
{chr(10).join([f'{msg["role"]}: {msg["content"]}' for msg in reversed(recent_messages[-5:])])}

When helping with part logging:
1. Ask for part name and OEM number
2. Request a photo
3. Assess condition (replace/renovate/good)
4. Suggest storage location
5. Generate QR code for tracking
6. Move to next step

Be conversational, encouraging, and detail-oriented.
"""
        
        # Call LLM
        chat = LlmChat(
            api_key=os.environ['EMERGENT_LLM_KEY'],
            session_id=user["user_id"],
            system_message=system_message
        ).with_model("openai", "gpt-4o-mini")
        
        user_message = UserMessage(text=chat_req.message)
        assistant_response = await chat.send_message(user_message)
        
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
        logging.error(f"Chat error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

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
