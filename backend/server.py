from fastapi import FastAPI, HTTPException, BackgroundTasks, Request, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
import os
import uuid
import jwt
from passlib.context import CryptContext
from motor.motor_asyncio import AsyncIOMotorClient
import logging
from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionResponse, CheckoutStatusResponse, CheckoutSessionRequest

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Database setup
MONGO_URL = os.getenv("MONGO_URL", "mongodb://localhost:27017")
DB_NAME = os.getenv("DB_NAME", "eduzone_db")

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

# Collections
users_collection = db.users
courses_collection = db.courses
enrollments_collection = db.enrollments
quizzes_collection = db.quizzes
quiz_attempts_collection = db.quiz_attempts
progress_collection = db.progress
payment_transactions_collection = db.payment_transactions

# Meeting collections
meetings_collection = db.meetings
meeting_participants_collection = db.meeting_participants
meeting_recordings_collection = db.meeting_recordings

# FastAPI app
app = FastAPI(title="EDUZONE API", description="Educational Platform API")

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Security
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()
SECRET_KEY = os.getenv("JWT_SECRET", "your-secret-key-change-in-production")

# Course packages (fixed prices for security)
COURSE_PACKAGES = {
    "basic": {"name": "Basic Course", "price": 29.99, "duration_days": 30},
    "premium": {"name": "Premium Course", "price": 79.99, "duration_days": 90},
    "pro": {"name": "Professional Course", "price": 149.99, "duration_days": 180},
    "lifetime": {"name": "Lifetime Access", "price": 299.99, "duration_days": 3650}
}

# Pydantic Models
class UserRegistration(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(..., min_length=6)
    role: str = Field(default="student", pattern="^(student|instructor|admin)$")

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Course(BaseModel):
    id: Optional[str] = None
    title: str = Field(..., min_length=3, max_length=200)
    description: str = Field(..., min_length=10, max_length=2000)
    instructor_id: Optional[str] = None
    instructor_name: Optional[str] = None
    category: str
    thumbnail_url: str
    price: float = Field(..., gt=0)
    level: str = Field(..., pattern="^(beginner|intermediate|advanced)$")
    duration_hours: int = Field(..., gt=0)
    lessons: List[Dict[str, Any]] = []
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

class Lesson(BaseModel):
    title: str
    description: str
    youtube_url: str
    duration_minutes: int
    order: int

class Quiz(BaseModel):
    id: Optional[str] = None
    course_id: str
    title: str
    description: str
    questions: List[Dict[str, Any]]
    passing_score: int = Field(..., ge=0, le=100)
    time_limit_minutes: int = Field(..., gt=0)

class QuizAttempt(BaseModel):
    quiz_id: str
    answers: Dict[str, Any]

class EnrollmentRequest(BaseModel):
    course_id: str
    package_type: str = Field(..., pattern="^(basic|premium|pro|lifetime)$")

class CheckoutRequest(BaseModel):
    course_id: str
    package_type: str

class Meeting(BaseModel):
    id: Optional[str] = None
    course_id: str
    instructor_id: Optional[str] = None
    title: str
    description: Optional[str] = None
    platform: str = Field(..., pattern="^(zoom|teams)$")  # zoom or teams
    meeting_type: str = Field(default="scheduled", pattern="^(instant|scheduled|recurring)$")
    start_time: datetime
    duration_minutes: int = Field(..., gt=0, le=480)  # max 8 hours
    timezone: str = "UTC"
    meeting_url: Optional[str] = None
    meeting_id: Optional[str] = None  # Platform-specific meeting ID
    meeting_password: Optional[str] = None
    waiting_room: bool = True
    auto_record: bool = False
    allow_join_before_host: bool = False
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    status: str = Field(default="scheduled", pattern="^(scheduled|active|completed|cancelled)$")

class MeetingCreate(BaseModel):
    course_id: str
    title: str
    description: Optional[str] = None
    platform: str = Field(..., pattern="^(zoom|teams)$")
    meeting_type: str = Field(default="scheduled", pattern="^(instant|scheduled|recurring)$")
    start_time: datetime
    duration_minutes: int = Field(..., gt=0, le=480)
    timezone: str = "UTC"
    meeting_password: Optional[str] = None
    waiting_room: bool = True
    auto_record: bool = False
    allow_join_before_host: bool = False

class MeetingParticipant(BaseModel):
    meeting_id: str
    user_id: str
    role: str = Field(..., pattern="^(host|participant)$")
    joined_at: Optional[datetime] = None
    left_at: Optional[datetime] = None
    duration_minutes: Optional[int] = 0

# Utility functions
def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(days=30)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm="HS256")

def verify_token(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=["HS256"])
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def get_current_user(payload: dict = Depends(verify_token)):
    user = await users_collection.find_one({"id": payload["user_id"]})
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return user

# Meeting utility functions
async def create_platform_meeting(meeting_data: dict, platform: str) -> dict:
    """
    Placeholder function for creating meetings on external platforms.
    This will be replaced with actual API calls when credentials are available.
    """
    # Generate mock meeting URL and ID for testing
    meeting_id = f"{platform}_{str(uuid.uuid4())[:8]}"
    meeting_url = f"https://{platform}.com/j/{meeting_id}"
    
    return {
        "meeting_id": meeting_id,
        "meeting_url": meeting_url,
        "password": meeting_data.get("meeting_password", ""),
        "status": "created"
    }

async def get_meeting_participants(meeting_id: str) -> List[dict]:
    """Get participants for a meeting"""
    participants = await meeting_participants_collection.find(
        {"meeting_id": meeting_id}, {"_id": 0}
    ).to_list(1000)
    
    # Populate user information
    for participant in participants:
        user = await users_collection.find_one({"id": participant["user_id"]})
        if user:
            participant["user_name"] = user["name"]
            participant["user_email"] = user["email"]
    
    return participants

async def check_meeting_access(user: dict, meeting_id: str) -> bool:
    """Check if user has access to a meeting"""
    meeting = await meetings_collection.find_one({"id": meeting_id})
    if not meeting:
        return False
    
    # Instructor/admin can access their meetings
    if user["role"] in ["instructor", "admin"] and meeting["instructor_id"] == user["id"]:
        return True
    
    # Students can access meetings for courses they're enrolled in
    if user["role"] == "student":
        enrollment = await enrollments_collection.find_one({
            "user_id": user["id"],
            "course_id": meeting["course_id"],
            "status": "active"
        })
        return enrollment is not None
    
    # Admins can access all meetings
    return user["role"] == "admin"

# Routes
@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "service": "eduzone-api"}

@app.post("/api/auth/register")
async def register_user(user_data: UserRegistration):
    # Check if user exists
    existing_user = await users_collection.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    user_id = str(uuid.uuid4())
    user = {
        "id": user_id,
        "name": user_data.name,
        "email": user_data.email,
        "password": hash_password(user_data.password),
        "role": user_data.role,
        "created_at": datetime.utcnow(),
        "profile_picture": f"https://ui-avatars.com/api/?name={user_data.name}&size=200"
    }
    
    await users_collection.insert_one(user)
    
    # Create token
    token = create_access_token({"user_id": user_id, "email": user_data.email, "role": user_data.role})
    
    return {
        "message": "User registered successfully",
        "token": token,
        "user": {
            "id": user_id,
            "name": user_data.name,
            "email": user_data.email,
            "role": user_data.role
        }
    }

@app.post("/api/auth/login")
async def login_user(login_data: UserLogin):
    user = await users_collection.find_one({"email": login_data.email})
    if not user or not verify_password(login_data.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_access_token({"user_id": user["id"], "email": user["email"], "role": user["role"]})
    
    return {
        "message": "Login successful",
        "token": token,
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "role": user["role"]
        }
    }

@app.get("/api/courses")
async def get_courses(category: Optional[str] = None, level: Optional[str] = None, limit: int = 20):
    query = {}
    if category:
        query["category"] = category
    if level:
        query["level"] = level
    
    courses = await courses_collection.find(query, {"_id": 0}).limit(limit).to_list(limit)
    return {"courses": courses}

@app.get("/api/courses/{course_id}")
async def get_course(course_id: str):
    course = await courses_collection.find_one({"id": course_id}, {"_id": 0})
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    return course

@app.post("/api/courses")
async def create_course(course_data: Course, current_user: dict = Depends(get_current_user)):
    if current_user["role"] not in ["instructor", "admin"]:
        raise HTTPException(status_code=403, detail="Only instructors can create courses")
    
    course_id = str(uuid.uuid4())
    course = {
        **course_data.dict(),
        "id": course_id,
        "instructor_id": current_user["id"],
        "instructor_name": current_user["name"],
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }
    
    await courses_collection.insert_one(course)
    return {"message": "Course created successfully", "course_id": course_id}

@app.post("/api/courses/{course_id}/enroll")
async def enroll_course(course_id: str, enrollment_data: EnrollmentRequest, current_user: dict = Depends(get_current_user)):
    # Check if course exists
    course = await courses_collection.find_one({"id": course_id})
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    
    # Check if already enrolled
    existing_enrollment = await enrollments_collection.find_one({
        "user_id": current_user["id"],
        "course_id": course_id
    })
    if existing_enrollment:
        raise HTTPException(status_code=400, detail="Already enrolled in this course")
    
    # Check if package type is valid
    if enrollment_data.package_type not in COURSE_PACKAGES:
        raise HTTPException(status_code=400, detail="Invalid package type")
    
    # Create enrollment
    enrollment_id = str(uuid.uuid4())
    package_info = COURSE_PACKAGES[enrollment_data.package_type]
    expiry_date = datetime.utcnow() + timedelta(days=package_info["duration_days"])
    
    enrollment = {
        "id": enrollment_id,
        "user_id": current_user["id"],
        "course_id": course_id,
        "package_type": enrollment_data.package_type,
        "enrolled_at": datetime.utcnow(),
        "expires_at": expiry_date,
        "progress": 0,
        "status": "active"
    }
    
    await enrollments_collection.insert_one(enrollment)
    return {"message": "Enrolled successfully", "enrollment_id": enrollment_id}

@app.get("/api/my-courses")
async def get_my_courses(current_user: dict = Depends(get_current_user)):
    enrollments = await enrollments_collection.find({"user_id": current_user["id"]}, {"_id": 0}).to_list(100)
    course_ids = [enrollment["course_id"] for enrollment in enrollments]
    
    if not course_ids:
        return {"courses": []}
    
    courses = await courses_collection.find({"id": {"$in": course_ids}}, {"_id": 0}).to_list(100)
    
    # Merge enrollment info with course info
    for course in courses:
        enrollment = next(e for e in enrollments if e["course_id"] == course["id"])
        course["enrollment"] = enrollment
    
    return {"courses": courses}

@app.get("/api/courses/{course_id}/quizzes")
async def get_course_quizzes(course_id: str, current_user: dict = Depends(get_current_user)):
    # Check enrollment
    enrollment = await enrollments_collection.find_one({
        "user_id": current_user["id"],
        "course_id": course_id
    })
    if not enrollment:
        raise HTTPException(status_code=403, detail="Not enrolled in this course")
    
    quizzes = await quizzes_collection.find({"course_id": course_id}).to_list(100)
    return {"quizzes": quizzes}

@app.post("/api/quizzes/{quiz_id}/attempt")
async def submit_quiz_attempt(quiz_id: str, attempt_data: QuizAttempt, current_user: dict = Depends(get_current_user)):
    quiz = await quizzes_collection.find_one({"id": quiz_id})
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found")
    
    # Calculate score
    correct_answers = 0
    total_questions = len(quiz["questions"])
    
    for i, question in enumerate(quiz["questions"]):
        question_id = f"q_{i}"
        if question_id in attempt_data.answers:
            if attempt_data.answers[question_id] == question.get("correct_answer"):
                correct_answers += 1
    
    score = int((correct_answers / total_questions) * 100)
    passed = score >= quiz["passing_score"]
    
    # Save attempt
    attempt_id = str(uuid.uuid4())
    attempt = {
        "id": attempt_id,
        "quiz_id": quiz_id,
        "user_id": current_user["id"],
        "answers": attempt_data.answers,
        "score": score,
        "passed": passed,
        "attempted_at": datetime.utcnow()
    }
    
    await quiz_attempts_collection.insert_one(attempt)
    
    return {
        "attempt_id": attempt_id,
        "score": score,
        "passed": passed,
        "total_questions": total_questions,
        "correct_answers": correct_answers
    }

# Stripe Payment Integration
@app.post("/api/payments/checkout")
async def create_checkout_session(request: Request, checkout_data: CheckoutRequest, current_user: dict = Depends(get_current_user)):
    try:
        # Validate course
        course = await courses_collection.find_one({"id": checkout_data.course_id})
        if not course:
            raise HTTPException(status_code=404, detail="Course not found")
        
        # Validate package
        if checkout_data.package_type not in COURSE_PACKAGES:
            raise HTTPException(status_code=400, detail="Invalid package type")
        
        package = COURSE_PACKAGES[checkout_data.package_type]
        
        # Setup Stripe
        api_key = os.getenv('STRIPE_API_KEY')
        if not api_key:
            raise HTTPException(status_code=500, detail="Payment system not configured")
        
        host_url = str(request.base_url)
        webhook_url = f"{host_url}api/webhook/stripe"
        stripe_checkout = StripeCheckout(api_key=api_key, webhook_url=webhook_url)
        
        # Create success and cancel URLs
        success_url = f"{host_url}success?session_id={{CHECKOUT_SESSION_ID}}"
        cancel_url = f"{host_url}cancel"
        
        # Create checkout session
        checkout_request = CheckoutSessionRequest(
            amount=package["price"],
            currency="usd",
            success_url=success_url,
            cancel_url=cancel_url,
            metadata={
                "user_id": current_user["id"],
                "course_id": checkout_data.course_id,
                "package_type": checkout_data.package_type,
                "source": "eduzone_course_purchase"
            }
        )
        
        session = await stripe_checkout.create_checkout_session(checkout_request)
        
        # Save transaction record
        transaction_id = str(uuid.uuid4())
        transaction = {
            "id": transaction_id,
            "session_id": session.session_id,
            "user_id": current_user["id"],
            "course_id": checkout_data.course_id,
            "package_type": checkout_data.package_type,
            "amount": package["price"],
            "currency": "usd",
            "payment_status": "pending",
            "created_at": datetime.utcnow()
        }
        
        await payment_transactions_collection.insert_one(transaction)
        
        return {"checkout_url": session.url, "session_id": session.session_id}
        
    except Exception as e:
        logger.error(f"Checkout error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to create checkout session: {str(e)}")

@app.get("/api/payments/status/{session_id}")
async def check_payment_status(session_id: str, current_user: dict = Depends(get_current_user)):
    try:
        # Get transaction
        transaction = await payment_transactions_collection.find_one({"session_id": session_id})
        if not transaction:
            raise HTTPException(status_code=404, detail="Transaction not found")
        
        # Setup Stripe
        api_key = os.getenv('STRIPE_API_KEY')
        stripe_checkout = StripeCheckout(api_key=api_key, webhook_url="")
        
        # Check status with Stripe
        checkout_status = await stripe_checkout.get_checkout_status(session_id)
        
        # Update transaction
        await payment_transactions_collection.update_one(
            {"session_id": session_id},
            {"$set": {"payment_status": checkout_status.payment_status, "updated_at": datetime.utcnow()}}
        )
        
        # If payment successful and not already enrolled
        if checkout_status.payment_status == "paid":
            existing_enrollment = await enrollments_collection.find_one({
                "user_id": transaction["user_id"],
                "course_id": transaction["course_id"]
            })
            
            if not existing_enrollment:
                # Create enrollment
                enrollment_id = str(uuid.uuid4())
                package_info = COURSE_PACKAGES[transaction["package_type"]]
                expiry_date = datetime.utcnow() + timedelta(days=package_info["duration_days"])
                
                enrollment = {
                    "id": enrollment_id,
                    "user_id": transaction["user_id"],
                    "course_id": transaction["course_id"],
                    "package_type": transaction["package_type"],
                    "enrolled_at": datetime.utcnow(),
                    "expires_at": expiry_date,
                    "progress": 0,
                    "status": "active"
                }
                
                await enrollments_collection.insert_one(enrollment)
        
        return {
            "payment_status": checkout_status.payment_status,
            "status": checkout_status.status,
            "amount_total": checkout_status.amount_total
        }
        
    except Exception as e:
        logger.error(f"Payment status error: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to check payment status: {str(e)}")

@app.post("/api/webhook/stripe")
async def stripe_webhook(request: Request):
    try:
        body = await request.body()
        signature = request.headers.get("Stripe-Signature")
        
        api_key = os.getenv('STRIPE_API_KEY')
        stripe_checkout = StripeCheckout(api_key=api_key, webhook_url="")
        
        webhook_response = await stripe_checkout.handle_webhook(body, signature)
        
        logger.info(f"Webhook received: {webhook_response.event_type}")
        
        return {"status": "success"}
        
    except Exception as e:
        logger.error(f"Webhook error: {str(e)}")
        raise HTTPException(status_code=400, detail=f"Webhook error: {str(e)}")

# Meeting Management Endpoints

@app.post("/api/meetings")
async def create_meeting(meeting_data: MeetingCreate, current_user: dict = Depends(get_current_user)):
    """Create a new meeting for a course"""
    if current_user["role"] not in ["instructor", "admin"]:
        raise HTTPException(status_code=403, detail="Only instructors and admins can create meetings")
    
    # Verify course exists and user has access
    course = await courses_collection.find_one({"id": meeting_data.course_id})
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    
    # Check if instructor owns the course or is admin
    if current_user["role"] == "instructor" and course["instructor_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="You can only create meetings for your own courses")
    
    try:
        # Create meeting on external platform (placeholder)
        platform_result = await create_platform_meeting(meeting_data.dict(), meeting_data.platform)
        
        # Create meeting record in database
        meeting_id = str(uuid.uuid4())
        meeting = {
            **meeting_data.dict(),
            "id": meeting_id,
            "instructor_id": current_user["id"],
            "meeting_url": platform_result["meeting_url"],
            "meeting_id": platform_result["meeting_id"],
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow(),
            "status": "scheduled"
        }
        
        await meetings_collection.insert_one(meeting)
        
        # Add enrolled students as participants
        enrollments = await enrollments_collection.find({
            "course_id": meeting_data.course_id,
            "status": "active"
        }).to_list(1000)
        
        participants = []
        for enrollment in enrollments:
            participant = {
                "id": str(uuid.uuid4()),
                "meeting_id": meeting_id,
                "user_id": enrollment["user_id"],
                "role": "participant",
                "created_at": datetime.utcnow()
            }
            participants.append(participant)
        
        if participants:
            await meeting_participants_collection.insert_many(participants)
        
        # Add instructor as host
        host_participant = {
            "id": str(uuid.uuid4()),
            "meeting_id": meeting_id,
            "user_id": current_user["id"],
            "role": "host",
            "created_at": datetime.utcnow()
        }
        await meeting_participants_collection.insert_one(host_participant)
        
        return {"message": "Meeting created successfully", "meeting_id": meeting_id, "meeting_url": platform_result["meeting_url"]}
        
    except Exception as e:
        logger.error(f"Failed to create meeting: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to create meeting")

@app.get("/api/meetings")
async def get_meetings(course_id: Optional[str] = None, current_user: dict = Depends(get_current_user)):
    """Get meetings for user"""
    query = {}
    
    if course_id:
        # Check access to specific course
        if current_user["role"] == "student":
            enrollment = await enrollments_collection.find_one({
                "user_id": current_user["id"],
                "course_id": course_id,
                "status": "active"
            })
            if not enrollment:
                raise HTTPException(status_code=403, detail="Not enrolled in this course")
        
        query["course_id"] = course_id
    else:
        # Get meetings based on user role
        if current_user["role"] == "instructor":
            query["instructor_id"] = current_user["id"]
        elif current_user["role"] == "student":
            # Get courses user is enrolled in
            enrollments = await enrollments_collection.find({
                "user_id": current_user["id"],
                "status": "active"
            }).to_list(1000)
            course_ids = [e["course_id"] for e in enrollments]
            if course_ids:
                query["course_id"] = {"$in": course_ids}
            else:
                return {"meetings": []}
    
    meetings = await meetings_collection.find(query, {"_id": 0}).sort([("start_time", 1)]).to_list(100)
    
    # Populate course information
    for meeting in meetings:
        course = await courses_collection.find_one({"id": meeting["course_id"]})
        if course:
            meeting["course_title"] = course["title"]
            meeting["instructor_name"] = course["instructor_name"]
    
    return {"meetings": meetings}

@app.get("/api/meetings/{meeting_id}")
async def get_meeting(meeting_id: str, current_user: dict = Depends(get_current_user)):
    """Get specific meeting details"""
    meeting = await meetings_collection.find_one({"id": meeting_id}, {"_id": 0})
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    
    # Check access
    if not await check_meeting_access(current_user, meeting_id):
        raise HTTPException(status_code=403, detail="Access denied to this meeting")
    
    # Get course information
    course = await courses_collection.find_one({"id": meeting["course_id"]})
    if course:
        meeting["course_title"] = course["title"]
        meeting["instructor_name"] = course["instructor_name"]
    
    # Get participants
    meeting["participants"] = await get_meeting_participants(meeting_id)
    
    return meeting

@app.put("/api/meetings/{meeting_id}")
async def update_meeting(meeting_id: str, meeting_data: MeetingCreate, current_user: dict = Depends(get_current_user)):
    """Update meeting details"""
    meeting = await meetings_collection.find_one({"id": meeting_id})
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    
    # Check permissions
    if current_user["role"] == "instructor" and meeting["instructor_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="You can only update your own meetings")
    elif current_user["role"] not in ["instructor", "admin"]:
        raise HTTPException(status_code=403, detail="Only instructors and admins can update meetings")
    
    try:
        # Update meeting record
        update_data = {
            **meeting_data.dict(),
            "updated_at": datetime.utcnow()
        }
        
        await meetings_collection.update_one(
            {"id": meeting_id},
            {"$set": update_data}
        )
        
        return {"message": "Meeting updated successfully"}
        
    except Exception as e:
        logger.error(f"Failed to update meeting: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to update meeting")

@app.delete("/api/meetings/{meeting_id}")
async def delete_meeting(meeting_id: str, current_user: dict = Depends(get_current_user)):
    """Delete a meeting"""
    meeting = await meetings_collection.find_one({"id": meeting_id})
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    
    # Check permissions
    if current_user["role"] == "instructor" and meeting["instructor_id"] != current_user["id"]:
        raise HTTPException(status_code=403, detail="You can only delete your own meetings")
    elif current_user["role"] not in ["instructor", "admin"]:
        raise HTTPException(status_code=403, detail="Only instructors and admins can delete meetings")
    
    try:
        # Delete meeting and participants
        await meetings_collection.delete_one({"id": meeting_id})
        await meeting_participants_collection.delete_many({"meeting_id": meeting_id})
        
        return {"message": "Meeting deleted successfully"}
        
    except Exception as e:
        logger.error(f"Failed to delete meeting: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to delete meeting")

@app.post("/api/meetings/{meeting_id}/join")
async def join_meeting(meeting_id: str, current_user: dict = Depends(get_current_user)):
    """Join a meeting (record participation)"""
    meeting = await meetings_collection.find_one({"id": meeting_id})
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    
    # Check access
    if not await check_meeting_access(current_user, meeting_id):
        raise HTTPException(status_code=403, detail="Access denied to this meeting")
    
    try:
        # Update participant record
        await meeting_participants_collection.update_one(
            {"meeting_id": meeting_id, "user_id": current_user["id"]},
            {"$set": {"joined_at": datetime.utcnow()}},
            upsert=True
        )
        
        return {
            "message": "Joined meeting successfully", 
            "meeting_url": meeting["meeting_url"],
            "meeting_id": meeting["meeting_id"],
            "platform": meeting["platform"]
        }
        
    except Exception as e:
        logger.error(f"Failed to join meeting: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to join meeting")

@app.get("/api/courses/{course_id}/meetings")
async def get_course_meetings(course_id: str, current_user: dict = Depends(get_current_user)):
    """Get meetings for a specific course"""
    # Check course access
    course = await courses_collection.find_one({"id": course_id})
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    
    # Check enrollment or ownership
    if current_user["role"] == "student":
        enrollment = await enrollments_collection.find_one({
            "user_id": current_user["id"],
            "course_id": course_id,
            "status": "active"
        })
        if not enrollment:
            raise HTTPException(status_code=403, detail="Not enrolled in this course")
    elif current_user["role"] == "instructor" and course["instructor_id"] != current_user["id"]:
        if current_user["role"] != "admin":
            raise HTTPException(status_code=403, detail="Access denied to this course")
    
    meetings = await meetings_collection.find(
        {"course_id": course_id}, {"_id": 0}
    ).sort([("start_time", 1)]).to_list(100)
    
    # Add course info to each meeting
    for meeting in meetings:
        meeting["course_title"] = course["title"]
        meeting["instructor_name"] = course["instructor_name"]
    
    return {"meetings": meetings}

# Admin endpoints
@app.post("/api/admin/users")
async def get_all_users(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    users = await users_collection.find({}, {"_id": 0, "password": 0}).to_list(1000)
    return {"users": users}

@app.put("/api/admin/users/{user_id}/role")
async def update_user_role(user_id: str, role_data: dict, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    new_role = role_data.get("role")
    if new_role not in ["student", "instructor", "admin"]:
        raise HTTPException(status_code=400, detail="Invalid role")
    
    result = await users_collection.update_one(
        {"id": user_id},
        {"$set": {"role": new_role}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    return {"message": "User role updated successfully"}

@app.delete("/api/admin/users/{user_id}")
async def delete_user(user_id: str, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    # Don't allow admins to delete themselves
    if user_id == current_user["id"]:
        raise HTTPException(status_code=400, detail="Cannot delete your own account")
    
    # Delete user enrollments first
    await enrollments_collection.delete_many({"user_id": user_id})
    
    # Delete user
    result = await users_collection.delete_one({"id": user_id})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    
    return {"message": "User deleted successfully"}

@app.delete("/api/admin/courses/{course_id}")
async def delete_course(course_id: str, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    # Delete course enrollments first
    await enrollments_collection.delete_many({"course_id": course_id})
    
    # Delete course quizzes and attempts
    quizzes = await quizzes_collection.find({"course_id": course_id}).to_list(100)
    for quiz in quizzes:
        await quiz_attempts_collection.delete_many({"quiz_id": quiz["id"]})
    await quizzes_collection.delete_many({"course_id": course_id})
    
    # Delete course
    result = await courses_collection.delete_one({"id": course_id})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Course not found")
    
    return {"message": "Course deleted successfully"}

@app.get("/api/admin/analytics")
async def get_admin_analytics(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    # Get analytics data
    total_users = await users_collection.count_documents({})
    total_courses = await courses_collection.count_documents({})
    total_enrollments = await enrollments_collection.count_documents({})
    
    # Get recent transactions
    recent_transactions = await payment_transactions_collection.find(
        {}, {"_id": 0}
    ).sort([("created_at", -1)]).limit(10).to_list(10)
    
    # Calculate total revenue
    revenue_pipeline = [
        {"$match": {"payment_status": "paid"}},
        {"$group": {"_id": None, "total": {"$sum": "$amount"}}}
    ]
    revenue_result = await payment_transactions_collection.aggregate(revenue_pipeline).to_list(1)
    total_revenue = revenue_result[0]["total"] if revenue_result else 0
    
    return {
        "totalUsers": total_users,
        "totalCourses": total_courses,
        "totalEnrollments": total_enrollments,
        "totalRevenue": total_revenue,
        "recentTransactions": recent_transactions
    }

@app.put("/api/admin/change-password")
async def change_admin_password(password_data: dict, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    
    current_password = password_data.get("current_password")
    new_password = password_data.get("new_password")
    
    if not current_password or not new_password:
        raise HTTPException(status_code=400, detail="Both current and new passwords are required")
    
    # Verify current password
    user = await users_collection.find_one({"id": current_user["id"]})
    if not verify_password(current_password, user["password"]):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    
    # Update password
    hashed_new_password = hash_password(new_password)
    await users_collection.update_one(
        {"id": current_user["id"]},
        {"$set": {"password": hashed_new_password}}
    )
    
    return {"message": "Password changed successfully"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)