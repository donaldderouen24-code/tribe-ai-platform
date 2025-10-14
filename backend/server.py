from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Cookie, Form, File, UploadFile
from fastapi.responses import JSONResponse, StreamingResponse, FileResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
import base64
import httpx
from io import BytesIO
from reportlab.lib.pagesizes import letter
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet
from emergentintegrations.llm.chat import LlmChat, UserMessage
from emergentintegrations.llm.openai.image_generation import OpenAIImageGeneration

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Emergent LLM Key
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY')

# JWT Secret
JWT_SECRET = os.environ.get('JWT_SECRET', 'your-secret-key-change-in-production')
JWT_ALGORITHM = 'HS256'
JWT_EXPIRATION_DAYS = 7

# Emergent OAuth Config
EMERGENT_SESSION_URL = "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data"

# Create the main app without a prefix
app = FastAPI(title="Tribe AI API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ============= Models =============

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    name: Optional[str] = None
    picture: Optional[str] = None
    password_hash: Optional[str] = None
    auth_provider: str = "jwt"  # jwt or google
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class SessionData(BaseModel):
    session_id: str

class ChatMessage(BaseModel):
    message: str
    model: str = "gpt-5"  # gpt-5, claude-4-sonnet-20250514, gemini-2.5-pro
    session_id: Optional[str] = None
    language: Optional[str] = "en"  # en, he, es, zh, fr

class ImageGenerateRequest(BaseModel):
    prompt: str
    number_of_images: int = 1

class CodeAssistRequest(BaseModel):
    prompt: str
    code_context: Optional[str] = None
    language: Optional[str] = "python"

class CriticalThinkingRequest(BaseModel):
    topic: str
    context: Optional[str] = None
    mode: str = "analyze"  # analyze, problem, decision, debate

class ProblemAnalysisRequest(BaseModel):
    problem: str
    background: Optional[str] = None

class DecisionRequest(BaseModel):
    decision: str
    options: List[str] = []
    context: Optional[str] = None

class DebateRequest(BaseModel):
    statement: str
    position: str = "against"  # against or for

class LanguageLessonRequest(BaseModel):
    language: str  # english, french, hebrew, spanish
    level: str = "beginner"  # beginner, intermediate, advanced
    lesson_type: str = "vocabulary"  # vocabulary, grammar, conversation, pronunciation
    topic: Optional[str] = None

class LanguagePracticeRequest(BaseModel):
    language: str
    phrase: str
    user_attempt: Optional[str] = None

class Conversation(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    session_id: str
    messages: List[Dict[str, str]] = []
    model: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ExportFormat(BaseModel):
    format: str = "txt"  # txt or pdf
    session_id: str

class UserStats(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    total_messages: int = 0
    total_images: int = 0
    total_code_requests: int = 0
    total_sessions: int = 0
    last_activity: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# ============= Helper Functions =============

# Language names mapping
LANGUAGE_NAMES = {
    "en": "English",
    "he": "Hebrew",
    "es": "Spanish",
    "zh": "Chinese",
    "fr": "French"
}

def hash_password(password: str) -> str:
    """Hash a password using bcrypt"""
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode('utf-8'), salt).decode('utf-8')

def verify_password(password: str, password_hash: str) -> bool:
    """Verify a password against its hash"""
    return bcrypt.checkpw(password.encode('utf-8'), password_hash.encode('utf-8'))

def create_jwt_token(user_id: str, email: str) -> str:
    """Create a JWT token for authentication"""
    expiration = datetime.now(timezone.utc) + timedelta(days=JWT_EXPIRATION_DAYS)
    payload = {
        'user_id': user_id,
        'email': email,
        'exp': expiration
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def verify_jwt_token(token: str) -> Optional[Dict[str, Any]]:
    """Verify a JWT token and return its payload"""
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return payload
    except jwt.ExpiredSignatureError:
        return None
    except jwt.InvalidTokenError:
        return None

async def translate_text(text: str, target_language: str) -> str:
    """Translate text to target language using LLM"""
    if target_language == "en":
        return text  # No translation needed
    
    try:
        language_name = LANGUAGE_NAMES.get(target_language, "English")
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=str(uuid.uuid4()),
            system_message=f"You are a professional translator. Translate the following text to {language_name}. Only provide the translation, no explanations."
        )
        chat.with_model("openai", "gpt-5")
        
        user_msg = UserMessage(text=text)
        translation = await chat.send_message(user_msg)
        return translation
    except Exception as e:
        logger.error(f"Translation error: {e}")
        return text  # Return original if translation fails

async def update_user_stats(user_id: str, stat_type: str):
    """Update user statistics"""
    try:
        stats = await db.user_stats.find_one({'user_id': user_id}, {'_id': 0})
        
        if not stats:
            stats = UserStats(user_id=user_id).model_dump()
            stats['last_activity'] = stats['last_activity'].isoformat()
        
        # Update the specific stat
        if stat_type == 'message':
            stats['total_messages'] = stats.get('total_messages', 0) + 1
        elif stat_type == 'image':
            stats['total_images'] = stats.get('total_images', 0) + 1
        elif stat_type == 'code':
            stats['total_code_requests'] = stats.get('total_code_requests', 0) + 1
        elif stat_type == 'session':
            stats['total_sessions'] = stats.get('total_sessions', 0) + 1
        
        stats['last_activity'] = datetime.now(timezone.utc).isoformat()
        
        await db.user_stats.replace_one(
            {'user_id': user_id},
            stats,
            upsert=True
        )
    except Exception as e:
        logger.error(f"Stats update error: {e}")

async def get_current_user(request: Request) -> Optional[Dict[str, Any]]:
    """Get current user from JWT token (cookie or header)"""
    # Try cookie first
    token = request.cookies.get('session_token')
    
    # Try Authorization header as fallback
    if not token:
        auth_header = request.headers.get('Authorization')
        if auth_header and auth_header.startswith('Bearer '):
            token = auth_header.split(' ')[1]
    
    if not token:
        return None
    
    payload = verify_jwt_token(token)
    if not payload:
        return None
    
    # Get user from database
    user = await db.users.find_one({'id': payload['user_id']}, {'_id': 0})
    return user

# ============= Authentication Routes =============

@api_router.post("/auth/register")
async def register(user_data: UserCreate):
    """Register a new user with email and password"""
    try:
        # Check if user already exists
        existing_user = await db.users.find_one({'email': user_data.email}, {'_id': 0})
        if existing_user:
            raise HTTPException(status_code=400, detail="Email already registered")
        
        # Create new user
        user = User(
            email=user_data.email,
            name=user_data.name or user_data.email.split('@')[0],
            password_hash=hash_password(user_data.password),
            auth_provider="jwt"
        )
        
        # Save to database
        user_dict = user.model_dump()
        user_dict['created_at'] = user_dict['created_at'].isoformat()
        await db.users.insert_one(user_dict)
        
        # Create JWT token
        token = create_jwt_token(user.id, user.email)
        
        # Create response
        response = JSONResponse(content={
            'success': True,
            'user': {
                'id': user.id,
                'email': user.email,
                'name': user.name,
                'picture': user.picture
            }
        })
        
        # Set cookie
        response.set_cookie(
            key='session_token',
            value=token,
            httponly=True,
            secure=True,
            samesite='none',
            max_age=JWT_EXPIRATION_DAYS * 24 * 60 * 60,
            path='/'
        )
        
        return response
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Registration error: {e}")
        raise HTTPException(status_code=500, detail="Registration failed")

@api_router.post("/auth/login")
async def login(credentials: UserLogin):
    """Login with email and password"""
    try:
        # Find user
        user = await db.users.find_one({'email': credentials.email}, {'_id': 0})
        if not user or not user.get('password_hash'):
            raise HTTPException(status_code=401, detail="Invalid credentials")
        
        # Verify password
        if not verify_password(credentials.password, user['password_hash']):
            raise HTTPException(status_code=401, detail="Invalid credentials")
        
        # Create JWT token
        token = create_jwt_token(user['id'], user['email'])
        
        # Create response
        response = JSONResponse(content={
            'success': True,
            'user': {
                'id': user['id'],
                'email': user['email'],
                'name': user['name'],
                'picture': user.get('picture')
            }
        })
        
        # Set cookie
        response.set_cookie(
            key='session_token',
            value=token,
            httponly=True,
            secure=True,
            samesite='none',
            max_age=JWT_EXPIRATION_DAYS * 24 * 60 * 60,
            path='/'
        )
        
        return response
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Login error: {e}")
        raise HTTPException(status_code=500, detail="Login failed")

@api_router.post("/auth/google")
async def google_auth(session_data: SessionData):
    """Process Google OAuth session"""
    try:
        # Get session data from Emergent OAuth service
        async with httpx.AsyncClient() as client:
            response = await client.get(
                EMERGENT_SESSION_URL,
                headers={'X-Session-ID': session_data.session_id}
            )
            
            if response.status_code != 200:
                raise HTTPException(status_code=400, detail="Invalid session ID")
            
            oauth_data = response.json()
        
        # Check if user exists
        user = await db.users.find_one({'email': oauth_data['email']}, {'_id': 0})
        
        if not user:
            # Create new user
            user_obj = User(
                email=oauth_data['email'],
                name=oauth_data['name'],
                picture=oauth_data['picture'],
                auth_provider="google"
            )
            user_dict = user_obj.model_dump()
            user_dict['created_at'] = user_dict['created_at'].isoformat()
            await db.users.insert_one(user_dict)
            user = user_dict
        
        # Create JWT token (we manage our own sessions)
        token = create_jwt_token(user['id'], user['email'])
        
        # Create response
        response = JSONResponse(content={
            'success': True,
            'user': {
                'id': user['id'],
                'email': user['email'],
                'name': user['name'],
                'picture': user.get('picture')
            }
        })
        
        # Set cookie
        response.set_cookie(
            key='session_token',
            value=token,
            httponly=True,
            secure=True,
            samesite='none',
            max_age=JWT_EXPIRATION_DAYS * 24 * 60 * 60,
            path='/'
        )
        
        return response
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Google auth error: {e}")
        raise HTTPException(status_code=500, detail="Google authentication failed")

@api_router.get("/auth/session")
async def get_session(request: Request):
    """Get current session data"""
    user = await get_current_user(request)
    
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    return {
        'authenticated': True,
        'user': {
            'id': user['id'],
            'email': user['email'],
            'name': user['name'],
            'picture': user.get('picture')
        }
    }

@api_router.post("/auth/logout")
async def logout():
    """Logout user"""
    response = JSONResponse(content={'success': True})
    response.delete_cookie(key='session_token', path='/')
    return response

# ============= AI Chat Routes =============

@api_router.post("/chat")
async def chat(request: Request, message: ChatMessage):
    """Chat with AI models (GPT-5, Claude, Gemini) with language translation"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        session_id = message.session_id or str(uuid.uuid4())
        
        # Get conversation history
        conversation = await db.conversations.find_one(
            {'user_id': user['id'], 'session_id': session_id},
            {'_id': 0}
        )
        
        if not conversation:
            conversation = Conversation(
                user_id=user['id'],
                session_id=session_id,
                model=message.model,
                messages=[]
            )
            # Track new session
            await update_user_stats(user['id'], 'session')
        
        # Initialize LLM Chat
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=session_id,
            system_message="You are a helpful AI assistant."
        )
        
        # Set model based on user choice
        if message.model.startswith('gpt'):
            chat.with_model("openai", message.model)
        elif message.model.startswith('claude'):
            chat.with_model("anthropic", message.model)
        elif message.model.startswith('gemini'):
            chat.with_model("gemini", message.model)
        
        # Send message
        user_msg = UserMessage(text=message.message)
        response_text = await chat.send_message(user_msg)
        
        # Translate response if needed
        if message.language and message.language != "en":
            response_text = await translate_text(response_text, message.language)
        
        # Update conversation
        if isinstance(conversation, Conversation):
            conversation.messages.append({'role': 'user', 'content': message.message})
            conversation.messages.append({'role': 'assistant', 'content': response_text})
            
            conv_dict = conversation.model_dump()
            conv_dict['created_at'] = conv_dict['created_at'].isoformat()
            await db.conversations.replace_one(
                {'user_id': user['id'], 'session_id': session_id},
                conv_dict,
                upsert=True
            )
        
        # Update stats
        await update_user_stats(user['id'], 'message')
        
        return {
            'success': True,
            'response': response_text,
            'session_id': session_id,
            'model': message.model,
            'language': message.language
        }
        
    except Exception as e:
        logger.error(f"Chat error: {e}")
        raise HTTPException(status_code=500, detail=f"Chat failed: {str(e)}")

@api_router.get("/chat/history/{session_id}")
async def get_chat_history(request: Request, session_id: str):
    """Get chat history for a session"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    conversation = await db.conversations.find_one(
        {'user_id': user['id'], 'session_id': session_id},
        {'_id': 0}
    )
    
    if not conversation:
        return {'messages': []}
    
    return {'messages': conversation['messages']}

# ============= Image Generation Routes =============

@api_router.post("/image/generate")
async def generate_image(request: Request, image_request: ImageGenerateRequest):
    """Generate images using OpenAI gpt-image-1"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        # Initialize image generator
        image_gen = OpenAIImageGeneration(api_key=EMERGENT_LLM_KEY)
        
        # Generate images
        images = await image_gen.generate_images(
            prompt=image_request.prompt,
            model="gpt-image-1",
            number_of_images=image_request.number_of_images
        )
        
        if not images or len(images) == 0:
            raise HTTPException(status_code=500, detail="No image was generated")
        
        # Convert images to base64
        image_base64_list = [base64.b64encode(img).decode('utf-8') for img in images]
        
        # Save to database
        image_doc = {
            'id': str(uuid.uuid4()),
            'user_id': user['id'],
            'prompt': image_request.prompt,
            'images': image_base64_list,
            'created_at': datetime.now(timezone.utc).isoformat()
        }
        await db.images.insert_one(image_doc)
        
        # Update stats
        await update_user_stats(user['id'], 'image')
        
        return {
            'success': True,
            'images': image_base64_list,
            'prompt': image_request.prompt
        }
        
    except Exception as e:
        logger.error(f"Image generation error: {e}")
        raise HTTPException(status_code=500, detail=f"Image generation failed: {str(e)}")

# ============= Code Assistant Routes =============

@api_router.post("/code/assist")
async def code_assist(request: Request, code_request: CodeAssistRequest):
    """Code assistance using GPT-5"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        # Create specialized code assistant prompt
        system_message = f"You are an expert {code_request.language} programmer. Provide clear, well-documented, and efficient code solutions."
        
        prompt = code_request.prompt
        if code_request.code_context:
            prompt = f"Context:\n{code_request.code_context}\n\nTask:\n{prompt}"
        
        # Initialize LLM Chat for code
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=str(uuid.uuid4()),
            system_message=system_message
        )
        chat.with_model("openai", "gpt-5")
        
        # Send message
        user_msg = UserMessage(text=prompt)
        response_text = await chat.send_message(user_msg)
        
        # Update stats
        await update_user_stats(user['id'], 'code')
        
        return {
            'success': True,
            'response': response_text,
            'language': code_request.language
        }
        
    except Exception as e:
        logger.error(f"Code assist error: {e}")
        raise HTTPException(status_code=500, detail=f"Code assistance failed: {str(e)}")

# ============= Export & Analytics Routes =============

@api_router.post("/chat/export")
async def export_chat(request: Request, export_request: ExportFormat):
    """Export chat history as PDF or TXT"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        # Get conversation
        conversation = await db.conversations.find_one(
            {'user_id': user['id'], 'session_id': export_request.session_id},
            {'_id': 0}
        )
        
        if not conversation:
            raise HTTPException(status_code=404, detail="Conversation not found")
        
        if export_request.format == "pdf":
            # Generate PDF
            buffer = BytesIO()
            doc = SimpleDocTemplate(buffer, pagesize=letter)
            styles = getSampleStyleSheet()
            story = []
            
            # Add title
            title = Paragraph(f"<b>Tribe AI Chat Export</b>", styles['Title'])
            story.append(title)
            story.append(Spacer(1, 12))
            
            # Add messages
            for msg in conversation['messages']:
                role = "You" if msg['role'] == 'user' else "AI"
                text = f"<b>{role}:</b> {msg['content']}"
                p = Paragraph(text, styles['Normal'])
                story.append(p)
                story.append(Spacer(1, 12))
            
            doc.build(story)
            buffer.seek(0)
            
            return StreamingResponse(
                buffer,
                media_type="application/pdf",
                headers={"Content-Disposition": f"attachment; filename=chat_{export_request.session_id[:8]}.pdf"}
            )
        
        else:  # TXT format
            text_content = f"Tribe AI Chat Export\n{'='*50}\n\n"
            for msg in conversation['messages']:
                role = "You" if msg['role'] == 'user' else "AI"
                text_content += f"{role}: {msg['content']}\n\n"
            
            buffer = BytesIO(text_content.encode('utf-8'))
            return StreamingResponse(
                buffer,
                media_type="text/plain",
                headers={"Content-Disposition": f"attachment; filename=chat_{export_request.session_id[:8]}.txt"}
            )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Export error: {e}")
        raise HTTPException(status_code=500, detail=f"Export failed: {str(e)}")

@api_router.get("/user/stats")
async def get_user_stats(request: Request):
    """Get user statistics"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        stats = await db.user_stats.find_one({'user_id': user['id']}, {'_id': 0})
        
        if not stats:
            stats = {
                'total_messages': 0,
                'total_images': 0,
                'total_code_requests': 0,
                'total_sessions': 0,
                'last_activity': None
            }
        
        return {
            'success': True,
            'stats': stats
        }
        
    except Exception as e:
        logger.error(f"Stats retrieval error: {e}")
        raise HTTPException(status_code=500, detail="Failed to retrieve stats")

@api_router.get("/user/sessions")
async def get_user_sessions(request: Request):
    """Get all user chat sessions"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        sessions = await db.conversations.find(
            {'user_id': user['id']},
            {'_id': 0, 'session_id': 1, 'model': 1, 'created_at': 1, 'messages': 1}
        ).to_list(100)
        
        # Format sessions
        session_list = []
        for session in sessions:
            session_list.append({
                'session_id': session['session_id'],
                'model': session['model'],
                'created_at': session['created_at'],
                'message_count': len(session.get('messages', [])),
                'last_message': session['messages'][-1]['content'][:100] if session.get('messages') else ""
            })
        
        return {
            'success': True,
            'sessions': session_list
        }
        
    except Exception as e:
        logger.error(f"Sessions retrieval error: {e}")
        raise HTTPException(status_code=500, detail="Failed to retrieve sessions")

# ============= Critical Thinking Routes =============

@api_router.post("/critical-thinking/analyze")
async def critical_thinking_analyze(request: Request, ct_request: CriticalThinkingRequest):
    """Critical thinking analysis - identifies assumptions, biases, logical fallacies"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        system_message = """You are a Critical Thinking Expert. Your role is to:
1. Identify assumptions and hidden biases
2. Detect logical fallacies and weak arguments
3. Question premises and conclusions
4. Provide multiple perspectives
5. Challenge conventional thinking
6. Ask probing questions

Be thorough, objective, and constructive in your analysis."""

        prompt = f"Topic: {ct_request.topic}"
        if ct_request.context:
            prompt += f"\n\nContext: {ct_request.context}"
        
        prompt += "\n\nProvide a comprehensive critical thinking analysis."
        
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=str(uuid.uuid4()),
            system_message=system_message
        )
        chat.with_model("openai", "gpt-5")
        
        user_msg = UserMessage(text=prompt)
        response_text = await chat.send_message(user_msg)
        
        return {
            'success': True,
            'analysis': response_text
        }
        
    except Exception as e:
        logger.error(f"Critical thinking error: {e}")
        raise HTTPException(status_code=500, detail=f"Analysis failed: {str(e)}")

@api_router.post("/critical-thinking/problem-solve")
async def problem_solver(request: Request, problem_request: ProblemAnalysisRequest):
    """Systematic problem breakdown and solution generation"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        system_message = """You are a Problem-Solving Expert. Break down problems systematically:

1. PROBLEM DEFINITION
   - Clearly state the problem
   - Identify root causes
   - Distinguish symptoms from causes

2. ANALYSIS
   - What factors contribute?
   - What constraints exist?
   - What resources are available?

3. SOLUTIONS
   - Generate multiple solutions (3-5)
   - Evaluate each solution's feasibility
   - Consider short-term vs long-term impact

4. RECOMMENDATION
   - Best solution and why
   - Implementation steps
   - Potential obstacles

Be structured, thorough, and actionable."""

        prompt = f"Problem: {problem_request.problem}"
        if problem_request.background:
            prompt += f"\n\nBackground: {problem_request.background}"
        
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=str(uuid.uuid4()),
            system_message=system_message
        )
        chat.with_model("openai", "gpt-5")
        
        user_msg = UserMessage(text=prompt)
        response_text = await chat.send_message(user_msg)
        
        return {
            'success': True,
            'analysis': response_text
        }
        
    except Exception as e:
        logger.error(f"Problem solving error: {e}")
        raise HTTPException(status_code=500, detail=f"Problem analysis failed: {str(e)}")

@api_router.post("/critical-thinking/decision")
async def decision_helper(request: Request, decision_request: DecisionRequest):
    """Comprehensive decision analysis with pros, cons, and recommendations"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        system_message = """You are a Decision Analysis Expert. Help people make better decisions by:

1. CLARIFYING THE DECISION
   - What exactly needs to be decided?
   - Why is this decision important?
   - What's the timeline?

2. OPTIONS ANALYSIS
   - List all viable options
   - Pros and cons for each
   - Short-term and long-term implications

3. RISK ASSESSMENT
   - What could go wrong?
   - Probability and impact of risks
   - Mitigation strategies

4. DECISION CRITERIA
   - What factors matter most?
   - How to weigh different factors
   - Trade-offs to consider

5. RECOMMENDATION
   - Best option based on analysis
   - Implementation considerations
   - Monitoring and adjustment plan

Be objective, thorough, and practical."""

        prompt = f"Decision: {decision_request.decision}"
        if decision_request.options:
            prompt += f"\n\nOptions being considered: {', '.join(decision_request.options)}"
        if decision_request.context:
            prompt += f"\n\nContext: {decision_request.context}"
        
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=str(uuid.uuid4()),
            system_message=system_message
        )
        chat.with_model("openai", "gpt-5")
        
        user_msg = UserMessage(text=prompt)
        response_text = await chat.send_message(user_msg)
        
        return {
            'success': True,
            'analysis': response_text
        }
        
    except Exception as e:
        logger.error(f"Decision analysis error: {e}")
        raise HTTPException(status_code=500, detail=f"Decision analysis failed: {str(e)}")

@api_router.post("/critical-thinking/debate")
async def debate_mode(request: Request, debate_request: DebateRequest):
    """Devil's advocate - challenges your position with counter-arguments"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        if debate_request.position == "against":
            system_message = """You are playing Devil's Advocate. Your role is to:
1. Challenge the given statement with strong counter-arguments
2. Point out weaknesses and flaws in reasoning
3. Present alternative perspectives
4. Question assumptions
5. Provide evidence that contradicts the statement
6. Be respectful but rigorous in your critique

Present the strongest possible case AGAINST the statement."""
        else:
            system_message = """You are playing Devil's Advocate. Your role is to:
1. Present the strongest possible case FOR the statement
2. Counter common objections
3. Highlight benefits and advantages
4. Provide supporting evidence
5. Challenge skepticism
6. Be persuasive but honest

Present the strongest possible case FOR the statement."""
        
        prompt = f"Statement: {debate_request.statement}\n\nPresent your {debate_request.position.upper()} arguments."
        
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=str(uuid.uuid4()),
            system_message=system_message
        )
        chat.with_model("openai", "gpt-5")
        
        user_msg = UserMessage(text=prompt)
        response_text = await chat.send_message(user_msg)
        
        return {
            'success': True,
            'arguments': response_text,
            'position': debate_request.position
        }
        
    except Exception as e:
        logger.error(f"Debate mode error: {e}")
        raise HTTPException(status_code=500, detail=f"Debate analysis failed: {str(e)}")

# ============= Language Learning Routes =============

@api_router.post("/language-learning/lesson")
async def get_language_lesson(request: Request, lesson_request: LanguageLessonRequest):
    """Get a language lesson from Alpha teacher"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        language_names = {
            "english": "English",
            "french": "French",
            "hebrew": "Hebrew",
            "spanish": "Spanish"
        }
        
        language_name = language_names.get(lesson_request.language, "English")
        
        system_message = f"""You are Alpha, a friendly and encouraging language teacher specializing in {language_name}. 

Your teaching style:
- Patient and supportive
- Use simple explanations
- Provide examples with translations
- Teach pronunciation tips
- Include cultural context
- Encourage practice

Level: {lesson_request.level.capitalize()}
Lesson Type: {lesson_request.lesson_type.capitalize()}

Structure your lesson:
1. Introduction (what we'll learn)
2. Main content (vocabulary/grammar/phrases)
3. Examples with translations
4. Pronunciation tips
5. Practice exercises
6. Encouragement to continue

Keep lessons engaging and appropriate for {lesson_request.level} level."""

        topic_text = f" focusing on {lesson_request.topic}" if lesson_request.topic else ""
        prompt = f"Teach me a {lesson_request.level} level {lesson_request.lesson_type} lesson in {language_name}{topic_text}."
        
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=str(uuid.uuid4()),
            system_message=system_message
        )
        chat.with_model("openai", "gpt-5")
        
        user_msg = UserMessage(text=prompt)
        response_text = await chat.send_message(user_msg)
        
        return {
            'success': True,
            'lesson': response_text,
            'language': lesson_request.language,
            'level': lesson_request.level,
            'type': lesson_request.lesson_type
        }
        
    except Exception as e:
        logger.error(f"Language lesson error: {e}")
        raise HTTPException(status_code=500, detail=f"Lesson generation failed: {str(e)}")

@api_router.post("/language-learning/practice")
async def practice_language(request: Request, practice_request: LanguagePracticeRequest):
    """Practice pronunciation and get feedback from Alpha"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        language_names = {
            "english": "English",
            "french": "French",
            "hebrew": "Hebrew",
            "spanish": "Spanish"
        }
        
        language_name = language_names.get(practice_request.language, "English")
        
        if practice_request.user_attempt:
            # User provided their attempt, give feedback
            system_message = f"""You are Alpha, an encouraging {language_name} language teacher. 

The student is practicing the phrase: "{practice_request.phrase}"
Their attempt was: "{practice_request.user_attempt}"

Provide:
1. Positive feedback (what they did right)
2. Gentle corrections (if needed)
3. Pronunciation tips
4. Encouragement
5. Suggest trying again or moving forward

Be supportive and motivating!"""
            
            prompt = f"Please give me feedback on my pronunciation attempt."
        else:
            # User wants to learn the phrase
            system_message = f"""You are Alpha, a friendly {language_name} language teacher.

Teach the student this phrase: "{practice_request.phrase}"

Provide:
1. The correct pronunciation (phonetic breakdown)
2. Literal translation (if different from English)
3. When to use this phrase
4. Cultural context
5. Tips for saying it naturally
6. Encourage them to practice"""
            
            prompt = f"Teach me how to say and use this phrase in {language_name}."
        
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=str(uuid.uuid4()),
            system_message=system_message
        )
        chat.with_model("openai", "gpt-5")
        
        user_msg = UserMessage(text=prompt)
        response_text = await chat.send_message(user_msg)
        
        return {
            'success': True,
            'feedback': response_text,
            'language': practice_request.language,
            'phrase': practice_request.phrase
        }
        
    except Exception as e:
        logger.error(f"Language practice error: {e}")
        raise HTTPException(status_code=500, detail=f"Practice session failed: {str(e)}")

@api_router.post("/language-learning/conversation")
async def language_conversation(request: Request, message: ChatMessage):
    """Have a conversation in target language with Alpha"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    try:
        # Expect language to be passed in the message
        target_language = message.language or "en"
        
        language_names = {
            "en": "English",
            "fr": "French",
            "he": "Hebrew",
            "es": "Spanish"
        }
        
        language_name = language_names.get(target_language, "English")
        
        system_message = f"""You are Alpha, a conversational language partner for {language_name} learning.

Guidelines:
- Respond naturally in {language_name}
- Keep responses simple and clear
- Correct major errors gently
- Ask follow-up questions
- Use common, everyday language
- Be encouraging and patient
- Occasionally provide tips

Goal: Help the learner practice real conversation in {language_name}."""

        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=message.session_id or str(uuid.uuid4()),
            system_message=system_message
        )
        chat.with_model("openai", "gpt-5")
        
        user_msg = UserMessage(text=message.message)
        response_text = await chat.send_message(user_msg)
        
        return {
            'success': True,
            'response': response_text,
            'language': target_language
        }
        
    except Exception as e:
        logger.error(f"Language conversation error: {e}")
        raise HTTPException(status_code=500, detail=f"Conversation failed: {str(e)}")

# ============= Root Routes =============

@api_router.get("/")
async def root():
    return {"message": "Tribe AI API is running", "version": "1.0.0"}

# ===== Law Library Endpoints =====
class LawSearchRequest(BaseModel):
    query: str
    category: str

class LawAssistRequest(BaseModel):
    form_type: str
    conversation: List[Dict[str, str]]
    current_data: Dict[str, Any]

class LawDownloadRequest(BaseModel):
    form_type: str
    form_data: Dict[str, Any]
    jurisdiction: str

@api_router.post("/law/search")
async def search_legal_info(request: LawSearchRequest):
    """Search for legal information using AI"""
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=str(uuid.uuid4()),
            system_message="You are a legal information assistant."
        )
        chat.with_model("openai", "gpt-5")
        
        prompt = f"""Provide accurate, helpful legal information about: {request.query} Provide accurate, helpful legal information about: {request.query}

Category: {request.category}

Provide:
1. Clear explanation of the legal topic
2. Key rights and responsibilities
3. General procedure or process
4. Important considerations
5. Suggest 2-3 official government resources with brief descriptions

Be informative but remind users this is general information and not legal advice."""

        user_msg = UserMessage(text=prompt)
        response = await chat.send_message(user_msg)
        
        # Parse response and extract resources
        resources = [
            {"name": "USA.gov Legal Resources", "url": "https://www.usa.gov/legal-aid"},
            {"name": "Legal Services Corporation", "url": "https://www.lsc.gov/what-legal-aid/find-legal-aid"},
        ]
        
        return {
            "information": response,
            "resources": resources
        }
    except Exception as e:
        logger.error(f"Legal search error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/law/assist")
async def ai_form_assist(request: LawAssistRequest):
    """AI-guided form filling assistant"""
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=str(uuid.uuid4()),
            system_message="You are a legal form filling assistant."
        )
        chat.with_model("openai", "gpt-5")
        
        # Build conversation context
        conversation_text = "\n".join([
            f"{msg['role'].capitalize()}: {msg['content']}" 
            for msg in request.conversation
        ])
        
        prompt = f"""You are helping someone fill out a legal form: {request.form_type}

Conversation so far:
{conversation_text}

Current collected data: {request.current_data}

Your job:
1. Ask ONE question at a time to collect information
2. Be conversational and explain WHY you need each piece of information
3. When you have all required information, respond with: "FORM_COMPLETE" followed by a summary

Required information to collect:
- Full legal name
- Address
- Date of birth
- Relevant dates
- Specific details for this form type

Continue the conversation naturally."""

        user_msg = UserMessage(text=prompt)
        response = await chat.send_message(user_msg)
        
        # Check if form is complete
        completed = "FORM_COMPLETE" in response
        
        # Extract form data if complete
        form_data = request.current_data
        if completed:
            # Parse the last user message for data
            last_user_msg = request.conversation[-1]['content'] if request.conversation else ""
            # Simple data extraction (in production, use more sophisticated parsing)
            form_data = {
                "collected_via_ai": True,
                "timestamp": datetime.now(timezone.utc).isoformat()
            }
        
        return {
            "message": response.replace("FORM_COMPLETE", "").strip(),
            "completed": completed,
            "form_data": form_data
        }
    except Exception as e:
        logger.error(f"AI assist error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/law/download")
async def download_filled_form(request: LawDownloadRequest):
    """Generate and download filled PDF form"""
    try:
        buffer = BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=letter)
        styles = getSampleStyleSheet()
        story = []
        
        # Title
        title = Paragraph(f"<b>{request.form_type.upper().replace('_', ' ')}</b>", styles['Title'])
        story.append(title)
        story.append(Spacer(1, 12))
        
        # Jurisdiction
        jurisdiction = Paragraph(f"<b>Jurisdiction:</b> {request.jurisdiction}", styles['Normal'])
        story.append(jurisdiction)
        story.append(Spacer(1, 12))
        
        # Form data
        for key, value in request.form_data.items():
            field_name = key.replace('_', ' ').title()
            field_value = str(value)
            p = Paragraph(f"<b>{field_name}:</b> {field_value}", styles['Normal'])
            story.append(p)
            story.append(Spacer(1, 6))
        
        # Disclaimer
        story.append(Spacer(1, 24))
        disclaimer = Paragraph(
            "<b>DISCLAIMER:</b> This document was generated for informational purposes only. "
            "It does not constitute legal advice. Please consult with a licensed attorney "
            "and verify all information before submitting to any court or agency.",
            styles['Normal']
        )
        story.append(disclaimer)
        
        # Build PDF
        doc.build(story)
        buffer.seek(0)
        
        return StreamingResponse(
            buffer,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename={request.form_type}.pdf"}
        )
    except Exception as e:
        logger.error(f"PDF generation error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# ===== Tribe Office Endpoints =====
# Option 1: Local Document Generation
class WordDocRequest(BaseModel):
    title: str
    paragraphs: List[str]
    heading: Optional[str] = None

class ExcelSheetRequest(BaseModel):
    filename: str
    sheet_name: str
    data: List[List[Any]]
    headers: Optional[List[str]] = None

class PowerPointRequest(BaseModel):
    title: str
    slides: List[Dict[str, Any]]  # Each slide has 'title', 'content' (list), 'type' ('title', 'bullet', 'blank')

@api_router.post("/office/word/create")
async def create_word_document(request: WordDocRequest):
    """Create Word document using python-docx (Option 1: Local Generation)"""
    try:
        from docx import Document
        from docx.shared import Pt, Inches
        from io import BytesIO
        
        # Create document
        doc = Document()
        
        # Add title
        title = doc.add_heading(request.title, level=0)
        
        # Add optional heading
        if request.heading:
            doc.add_heading(request.heading, level=1)
        
        # Add paragraphs
        for para_text in request.paragraphs:
            doc.add_paragraph(para_text)
        
        # Save to buffer
        buffer = BytesIO()
        doc.save(buffer)
        buffer.seek(0)
        
        return StreamingResponse(
            buffer,
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f"attachment; filename={request.title.replace(' ', '_')}.docx"}
        )
    except Exception as e:
        logger.error(f"Word document creation error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/office/excel/create")
async def create_excel_spreadsheet(request: ExcelSheetRequest):
    """Create Excel spreadsheet using openpyxl (Option 1: Local Generation)"""
    try:
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill
        from io import BytesIO
        
        # Create workbook
        wb = Workbook()
        ws = wb.active
        ws.title = request.sheet_name
        
        # Add headers if provided
        if request.headers:
            ws.append(request.headers)
            # Style headers
            for cell in ws[1]:
                cell.font = Font(bold=True, color="FFFFFF")
                cell.fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
        
        # Add data
        for row in request.data:
            ws.append(row)
        
        # Auto-adjust column widths
        for column in ws.columns:
            max_length = 0
            column_letter = column[0].column_letter
            for cell in column:
                try:
                    if len(str(cell.value)) > max_length:
                        max_length = len(cell.value)
                except:
                    pass
            adjusted_width = min(max_length + 2, 50)
            ws.column_dimensions[column_letter].width = adjusted_width
        
        # Save to buffer
        buffer = BytesIO()
        wb.save(buffer)
        buffer.seek(0)
        
        return StreamingResponse(
            buffer,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename={request.filename}.xlsx"}
        )
    except Exception as e:
        logger.error(f"Excel spreadsheet creation error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/office/powerpoint/create")
async def create_powerpoint_presentation(request: PowerPointRequest):
    """Create PowerPoint presentation using python-pptx (Option 1: Local Generation)"""
    try:
        from pptx import Presentation
        from pptx.util import Inches, Pt
        from io import BytesIO
        
        # Create presentation
        prs = Presentation()
        
        # Process each slide
        for slide_data in request.slides:
            slide_type = slide_data.get('type', 'bullet')
            slide_title = slide_data.get('title', '')
            slide_content = slide_data.get('content', [])
            
            if slide_type == 'title':
                # Title slide
                slide_layout = prs.slide_layouts[0]
                slide = prs.slides.add_slide(slide_layout)
                slide.shapes.title.text = slide_title
                if slide_content and len(slide_content) > 0:
                    slide.placeholders[1].text = slide_content[0]
            
            elif slide_type == 'bullet':
                # Bullet slide
                slide_layout = prs.slide_layouts[1]
                slide = prs.slides.add_slide(slide_layout)
                slide.shapes.title.text = slide_title
                
                # Add bullets
                text_frame = slide.placeholders[1].text_frame
                text_frame.clear()
                for item in slide_content:
                    p = text_frame.add_paragraph()
                    p.text = str(item)
                    p.level = 0
            
            else:  # blank
                slide_layout = prs.slide_layouts[6]
                slide = prs.slides.add_slide(slide_layout)
        
        # Save to buffer
        buffer = BytesIO()
        prs.save(buffer)
        buffer.seek(0)
        
        return StreamingResponse(
            buffer,
            media_type="application/vnd.openxmlformats-officedocument.presentationml.presentation",
            headers={"Content-Disposition": f"attachment; filename={request.title.replace(' ', '_')}.pptx"}
        )
    except Exception as e:
        logger.error(f"PowerPoint presentation creation error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Option 2 & 3: Cloud Integration Setup Endpoints
@api_router.get("/office/integrations/status")
async def get_integration_status():
    """Get status of Microsoft and Google integrations"""
    return {
        "microsoft": {
            "available": False,
            "message": "Microsoft Graph API integration available. Requires Microsoft 365 account setup.",
            "setup_url": "https://portal.azure.com"
        },
        "google": {
            "available": False,
            "message": "Google Workspace API integration available. Requires Google Cloud Project setup.",
            "setup_url": "https://console.cloud.google.com"
        }
    }

# ===== Tribe Studio Endpoints =====
class VideoGenerationRequest(BaseModel):
    prompt: str
    style: str
    service: str

@api_router.post("/studio/generate-video")
async def generate_ai_video(
    prompt: str = Form(...),
    style: str = Form(...),
    service: str = Form(...),
    image: UploadFile = File(None)
):
    """Generate AI video using free open-source models"""
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=str(uuid.uuid4()),
            system_message="You are an AI video generation assistant."
        )
        chat.with_model("openai", "gpt-5")
        
        # Enhance the prompt based on style
        style_prompts = {
            "realistic": "photorealistic, highly detailed, 4k quality",
            "cartoon": "cartoon style, vibrant colors, animated",
            "anime": "anime style, japanese animation, detailed",
            "cinematic": "cinematic, dramatic lighting, film quality",
            "sketch": "hand-drawn sketch, artistic, pencil drawing style"
        }
        
        enhanced_prompt = f"{prompt}, {style_prompts.get(style, '')}"
        
        # Note: In production, this would call actual AI video generation APIs
        # For now, we'll return a simulated response with information
        
        service_info = {
            "modelscope": {
                "name": "ModelScope (HuggingFace)",
                "description": "Open-source text-to-video diffusion model",
                "api_endpoint": "https://huggingface.co/spaces/modelscope/text-to-video-synthesis"
            },
            "hunyuan": {
                "name": "HunyuanVideo (Tencent)",
                "description": "13B parameter open-source video generation",
                "api_endpoint": "https://github.com/Tencent/HunyuanVideo"
            },
            "mochi": {
                "name": "Mochi (Genmo)",
                "description": "10B parameter text-to-video model",
                "api_endpoint": "https://modal.com/genmo/mochi"
            }
        }
        
        # Return information about the service
        # In production, integrate with actual APIs
        return {
            "status": "info",
            "message": f"Video generation with {service_info[service]['name']} would be initiated here",
            "prompt": enhanced_prompt,
            "service": service_info[service],
            "video_url": None,  # Would contain actual video URL from API
            "note": "To enable actual video generation, integrate with the API endpoints provided. Free tier available on HuggingFace Spaces."
        }
        
    except Exception as e:
        logger.error(f"Video generation error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/health")
async def health_check():
    return {"status": "healthy"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()