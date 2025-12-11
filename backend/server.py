from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import httpx
from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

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
    car_id: str
    part_id: Optional[str] = None
    user_id: str
    log_type: str  # "disassembly" or "assembly"
    action: str
    details: str
    photos: Optional[List[str]] = []
    timestamp: datetime

class LogCreate(BaseModel):
    car_id: str
    part_id: Optional[str] = None
    log_type: str
    action: str
    details: str
    photos: Optional[List[str]] = []

class ChatMessage(BaseModel):
    message_id: str
    user_id: str
    car_id: Optional[str] = None
    role: str  # "user" or "assistant"
    content: str
    timestamp: datetime

class ChatRequest(BaseModel):
    message: str
    car_id: Optional[str] = None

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

# ============= CAR ENDPOINTS =============
@api_router.get("/cars", response_model=List[Car])
async def get_cars(user = Depends(get_current_user)):
    cars = await db.cars.find({"user_id": user["user_id"]}, {"_id": 0}).to_list(1000)
    return cars

@api_router.post("/cars", response_model=Car)
async def create_car(car_data: CarCreate, user = Depends(get_current_user)):
    car_id = f"car_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    
    car = Car(
        car_id=car_id,
        user_id=user["user_id"],
        model=car_data.model,
        year=car_data.year,
        vin=car_data.vin,
        purchase_price=car_data.purchase_price or 0.0,
        current_value=car_data.current_value or 0.0,
        photos=car_data.photos or [],
        created_at=now,
        updated_at=now
    )
    
    await db.cars.insert_one(car.dict())
    return car

@api_router.get("/cars/{car_id}", response_model=Car)
async def get_car(car_id: str, user = Depends(get_current_user)):
    car = await db.cars.find_one({"car_id": car_id, "user_id": user["user_id"]}, {"_id": 0})
    if not car:
        raise HTTPException(status_code=404, detail="Car not found")
    return car

# ============= PARTS ENDPOINTS =============
@api_router.get("/parts", response_model=List[Part])
async def get_parts(car_id: Optional[str] = None, user = Depends(get_current_user)):
    query = {"user_id": user["user_id"]}
    if car_id:
        query["car_id"] = car_id
    
    parts = await db.parts.find(query, {"_id": 0}).to_list(1000)
    return parts

@api_router.post("/parts", response_model=Part)
async def create_part(part_data: PartCreate, user = Depends(get_current_user)):
    # Verify car belongs to user
    car = await db.cars.find_one({"car_id": part_data.car_id, "user_id": user["user_id"]}, {"_id": 0})
    if not car:
        raise HTTPException(status_code=404, detail="Car not found")
    
    part_id = f"part_{uuid.uuid4().hex[:12]}"
    qr_code = f"QR_{uuid.uuid4().hex[:8].upper()}"
    now = datetime.now(timezone.utc)
    
    part = Part(
        part_id=part_id,
        car_id=part_data.car_id,
        user_id=user["user_id"],
        name=part_data.name,
        oem_number=part_data.oem_number,
        status=part_data.status or "available",
        location=part_data.location,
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
async def get_logs(car_id: Optional[str] = None, user = Depends(get_current_user)):
    query = {"user_id": user["user_id"]}
    if car_id:
        query["car_id"] = car_id
    
    logs = await db.logs.find(query, {"_id": 0}).sort("timestamp", -1).to_list(1000)
    return logs

@api_router.post("/logs", response_model=Log)
async def create_log(log_data: LogCreate, user = Depends(get_current_user)):
    # Verify car belongs to user
    car = await db.cars.find_one({"car_id": log_data.car_id, "user_id": user["user_id"]}, {"_id": 0})
    if not car:
        raise HTTPException(status_code=404, detail="Car not found")
    
    log_id = f"log_{uuid.uuid4().hex[:12]}"
    
    log = Log(
        log_id=log_id,
        car_id=log_data.car_id,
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
            car_id=chat_req.car_id,
            role="user",
            content=chat_req.message,
            timestamp=datetime.now(timezone.utc)
        )
        await db.chat_messages.insert_one(user_msg.dict())
        
        # Get context: user's cars and recent messages
        cars = await db.cars.find({"user_id": user["user_id"]}, {"_id": 0}).to_list(10)
        recent_messages = await db.chat_messages.find(
            {"user_id": user["user_id"]},
            {"_id": 0}
        ).sort("timestamp", -1).limit(10).to_list(10)
        
        # Build context
        context = f"User: {user['name']}\n"
        if cars:
            context += f"\nUser's cars:\n"
            for car in cars:
                context += f"- {car['year']} {car['model']} (VIN: {car['vin']})\n"
        
        # System message for the AI assistant
        system_message = f"""You are an expert classic car restoration assistant specializing in 1961 Jaguar E-Types and similar vintage cars. 
        
You help users with:
- Adding and managing their restoration projects
- Logging disassembly and assembly steps
- Parts inventory management
- Restoration guidance and best practices
- QR code tracking
- Photo documentation

Be conversational, helpful, and concise. When users want to add cars or parts, guide them through the process.

{context}

Previous conversation:
{chr(10).join([f'{msg["role"]}: {msg["content"]}' for msg in reversed(recent_messages[-5:])])}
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
            car_id=chat_req.car_id,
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
async def get_chat_history(car_id: Optional[str] = None, limit: int = 50, user = Depends(get_current_user)):
    query = {"user_id": user["user_id"]}
    if car_id:
        query["car_id"] = car_id
    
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
