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


# ==========================================
# TRIBE DATING - Complete Dating Platform
# ==========================================

# Tribe Dating Models
class DatingProfile(BaseModel):
    user_id: str
    email: str
    display_name: str
    age: int
    gender: str  # male, female, non-binary, other
    looking_for: List[str]  # List of genders interested in
    religious_section: str  # plenty_of_jews, christians_of_light, islam, dating_for_all
    denomination: Optional[str] = None
    practice_level: Optional[str] = None  # very_religious, moderately_religious, spiritual, not_religious
    
    # Location
    city: str
    state: Optional[str] = None
    country: str
    zip_code: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    show_exact_location: bool = False
    
    # Physical
    height: Optional[str] = None  # e.g., "5'8\""
    body_type: Optional[str] = None
    ethnicity: Optional[str] = None
    
    # Lifestyle
    smoking: Optional[str] = None
    drinking: Optional[str] = None
    has_children: Optional[str] = None
    wants_children: Optional[str] = None
    education: Optional[str] = None
    occupation: Optional[str] = None
    
    # Profile
    bio: str
    interests: List[str] = []
    values: List[str] = []
    photos: List[str] = []  # URLs to uploaded photos (max 5)
    verified: bool = False
    
    # Preferences
    age_range_min: int = 18
    age_range_max: int = 99
    distance_radius: int = 50  # miles
    
    # Metadata
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    last_active: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    is_active: bool = True
    blocked_users: List[str] = []
    reported_by: List[str] = []

class DatingMatch(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user1_id: str
    user2_id: str
    user1_liked: bool = False
    user2_liked: bool = False
    matched: bool = False
    matched_at: Optional[datetime] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class DatingMessage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    sender_id: str
    receiver_id: str
    message: str
    photo_url: Optional[str] = None
    read: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class DatingGroup(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    description: str
    religious_section: str
    category: str  # social, events, faith_based, hobbies, etc.
    creator_id: str
    members: List[str] = []
    moderators: List[str] = []
    is_public: bool = True
    photo_url: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    is_active: bool = True

class GroupMessage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    group_id: str
    sender_id: str
    message: str
    photo_url: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class DatingEvent(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: str
    event_type: str  # party, meetup, activity, religious_event
    religious_section: str
    creator_id: str
    location: str
    city: str
    date_time: datetime
    photo_url: Optional[str] = None
    attendees: List[str] = []
    max_attendees: Optional[int] = None
    safety_guidelines: List[str] = []
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    expires_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc) + timedelta(weeks=2))
    is_active: bool = True

# Request/Response Models
class CreateDatingProfileRequest(BaseModel):
    display_name: str
    age: int
    gender: str
    looking_for: List[str]
    religious_section: str
    denomination: Optional[str] = None
    practice_level: Optional[str] = None
    city: str
    state: Optional[str] = None
    country: str
    zip_code: Optional[str] = None
    bio: str
    interests: List[str] = []
    height: Optional[str] = None
    body_type: Optional[str] = None
    smoking: Optional[str] = None
    drinking: Optional[str] = None
    education: Optional[str] = None
    occupation: Optional[str] = None

class UpdateDatingProfileRequest(BaseModel):
    display_name: Optional[str] = None
    bio: Optional[str] = None
    interests: Optional[List[str]] = None
    age_range_min: Optional[int] = None
    age_range_max: Optional[int] = None
    distance_radius: Optional[int] = None

class SearchProfilesRequest(BaseModel):
    religious_section: Optional[str] = None
    gender: Optional[List[str]] = None
    age_min: Optional[int] = None
    age_max: Optional[int] = None
    distance_radius: Optional[int] = None
    city: Optional[str] = None
    limit: int = 20
    offset: int = 0

class SendMessageRequest(BaseModel):
    receiver_id: str
    message: str

class CreateGroupRequest(BaseModel):
    name: str
    description: str
    religious_section: str
    category: str
    is_public: bool = True

class CreateEventRequest(BaseModel):
    title: str
    description: str
    event_type: str
    religious_section: str
    location: str
    city: str
    date_time: datetime
    max_attendees: Optional[int] = None
    safety_guidelines: List[str] = []

# ==========================================
# TRIBE DATING API ENDPOINTS
# ==========================================

# Create/Update Dating Profile
@api_router.post("/dating/profile")
async def create_dating_profile(request: CreateDatingProfileRequest, user_email: str = Cookie(None)):
    """Create or update dating profile"""
    try:
        if not user_email:
            # For guest users, create a temporary user
            user_email = f"guest_{str(uuid.uuid4())[:8]}@tribe.dating"
            user_id = str(uuid.uuid4())
            
            # Create a guest user in database
            guest_user = {
                "id": user_id,
                "email": user_email,
                "name": request.display_name,
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.users.insert_one(guest_user)
        else:
            # Get user ID from email
            user = await db.users.find_one({"email": user_email})
            if not user:
                raise HTTPException(status_code=404, detail="User not found")
            user_id = user["id"]
        
        # Check if profile already exists
        existing_profile = await db.dating_profiles.find_one({"user_id": user_id})
        
        profile_data = {
            "user_id": user_id,
            "email": user_email,
            **request.dict(),
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "last_active": datetime.now(timezone.utc).isoformat()
        }
        
        if existing_profile:
            # Update existing profile
            await db.dating_profiles.update_one(
                {"user_id": user_id},
                {"$set": profile_data}
            )
            message = "Profile updated successfully"
        else:
            # Create new profile
            profile_data["created_at"] = datetime.now(timezone.utc).isoformat()
            profile_data["photos"] = []
            profile_data["blocked_users"] = []
            profile_data["reported_by"] = []
            profile_data["verified"] = False
            profile_data["is_active"] = True
            profile_data["age_range_min"] = 18
            profile_data["age_range_max"] = 99
            profile_data["distance_radius"] = 50
            profile_data["show_exact_location"] = False
            
            await db.dating_profiles.insert_one(profile_data)
            message = "Profile created successfully"
        
        # Set cookie for guest users
        response_data = {"message": message, "profile": profile_data, "user_email": user_email}
        return response_data
        
    except Exception as e:
        logger.error(f"Create dating profile error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Get User's Dating Profile
@api_router.get("/dating/profile/me")
async def get_my_dating_profile(user_email: str = Cookie(None)):
    """Get current user's dating profile"""
    try:
        if not user_email:
            raise HTTPException(status_code=401, detail="Not authenticated")
        
        profile = await db.dating_profiles.find_one({"email": user_email})
        if not profile:
            return {"profile": None, "message": "No profile found"}
        
        profile["_id"] = str(profile["_id"])
        return {"profile": profile}
        
    except Exception as e:
        logger.error(f"Get dating profile error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Search/Browse Profiles
@api_router.post("/dating/search")
async def search_dating_profiles(request: SearchProfilesRequest, user_email: str = Cookie(None)):
    """Search and filter dating profiles"""
    try:
        # Get current user's profile if logged in
        my_profile = None
        if user_email:
            my_profile = await db.dating_profiles.find_one({"email": user_email})
        
        # Build query
        query = {"is_active": True}
        
        if my_profile:
            query["user_id"] = {"$ne": my_profile["user_id"]}
        
        # Filter by religious section
        if request.religious_section:
            query["religious_section"] = request.religious_section
        elif my_profile:
            # Default to user's section
            query["religious_section"] = my_profile["religious_section"]
        
        # Filter by gender
        if request.gender:
            query["gender"] = {"$in": request.gender}
        elif my_profile and my_profile.get("looking_for"):
            query["gender"] = {"$in": my_profile["looking_for"]}
        
        # Filter by age
        age_min = request.age_min or (my_profile.get("age_range_min", 18) if my_profile else 18)
        age_max = request.age_max or (my_profile.get("age_range_max", 99) if my_profile else 99)
        query["age"] = {"$gte": age_min, "$lte": age_max}
        
        # Filter by city if specified
        if request.city:
            query["city"] = {"$regex": request.city, "$options": "i"}
        
        # Filter out blocked users
        if my_profile and my_profile.get("blocked_users"):
            query["user_id"] = {"$nin": my_profile["blocked_users"]}
        
        # Get profiles
        profiles = await db.dating_profiles.find(query).skip(request.offset).limit(request.limit).to_list(length=request.limit)
        
        # Remove sensitive data
        for profile in profiles:
            profile["_id"] = str(profile["_id"])
            # Calculate distance (simplified - in production use proper geospatial queries)
            profile["distance"] = "Unknown"  # Would calculate based on coordinates
        
        return {"profiles": profiles, "count": len(profiles)}
        
    except Exception as e:
        logger.error(f"Search profiles error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Like a Profile
@api_router.post("/dating/like/{user_id}")
async def like_profile(user_id: str, user_email: str = Cookie(None)):
    """Like another user's profile"""
    try:
        if not user_email:
            raise HTTPException(status_code=401, detail="Not authenticated")
        
        my_profile = await db.dating_profiles.find_one({"email": user_email})
        if not my_profile:
            raise HTTPException(status_code=404, detail="Create your profile first")
        
        my_user_id = my_profile["user_id"]
        
        # Check if match already exists
        existing_match = await db.dating_matches.find_one({
            "$or": [
                {"user1_id": my_user_id, "user2_id": user_id},
                {"user1_id": user_id, "user2_id": my_user_id}
            ]
        })
        
        if existing_match:
            # Update the match
            if existing_match["user1_id"] == my_user_id:
                await db.dating_matches.update_one(
                    {"id": existing_match["id"]},
                    {"$set": {"user1_liked": True}}
                )
                is_match = existing_match.get("user2_liked", False)
            else:
                await db.dating_matches.update_one(
                    {"id": existing_match["id"]},
                    {"$set": {"user2_liked": True}}
                )
                is_match = existing_match.get("user1_liked", False)
            
            if is_match:
                await db.dating_matches.update_one(
                    {"id": existing_match["id"]},
                    {"$set": {"matched": True, "matched_at": datetime.now(timezone.utc).isoformat()}}
                )
                return {"message": "It's a match!", "matched": True}
        else:
            # Create new match record
            match_data = {
                "id": str(uuid.uuid4()),
                "user1_id": my_user_id,
                "user2_id": user_id,
                "user1_liked": True,
                "user2_liked": False,
                "matched": False,
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.dating_matches.insert_one(match_data)
        
        return {"message": "Profile liked", "matched": False}
        
    except Exception as e:
        logger.error(f"Like profile error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Get Matches
@api_router.get("/dating/matches")
async def get_my_matches(user_email: str = Cookie(None)):
    """Get all matches for current user"""
    try:
        if not user_email:
            raise HTTPException(status_code=401, detail="Not authenticated")
        
        my_profile = await db.dating_profiles.find_one({"email": user_email})
        if not my_profile:
            raise HTTPException(status_code=404, detail="Create your profile first")
        
        my_user_id = my_profile["user_id"]
        
        # Get all matches
        matches = await db.dating_matches.find({
            "matched": True,
            "$or": [{"user1_id": my_user_id}, {"user2_id": my_user_id}]
        }).to_list(length=None)
        
        # Get profile details for each match
        match_profiles = []
        for match in matches:
            other_user_id = match["user2_id"] if match["user1_id"] == my_user_id else match["user1_id"]
            other_profile = await db.dating_profiles.find_one({"user_id": other_user_id})
            if other_profile:
                other_profile["_id"] = str(other_profile["_id"])
                match_profiles.append({
                    "match_id": match["id"],
                    "matched_at": match.get("matched_at"),
                    "profile": other_profile
                })
        
        return {"matches": match_profiles}
        
    except Exception as e:
        logger.error(f"Get matches error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Send Message
@api_router.post("/dating/messages/send")
async def send_dating_message(request: SendMessageRequest, user_email: str = Cookie(None)):
    """Send a message to a match"""
    try:
        if not user_email:
            raise HTTPException(status_code=401, detail="Not authenticated")
        
        my_profile = await db.dating_profiles.find_one({"email": user_email})
        if not my_profile:
            raise HTTPException(status_code=404, detail="Create your profile first")
        
        my_user_id = my_profile["user_id"]
        
        # Check if users are matched
        match = await db.dating_matches.find_one({
            "matched": True,
            "$or": [
                {"user1_id": my_user_id, "user2_id": request.receiver_id},
                {"user1_id": request.receiver_id, "user2_id": my_user_id}
            ]
        })
        
        if not match:
            raise HTTPException(status_code=403, detail="You can only message your matches")
        
        # Create message
        message_data = {
            "id": str(uuid.uuid4()),
            "sender_id": my_user_id,
            "receiver_id": request.receiver_id,
            "message": request.message,
            "read": False,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        
        await db.dating_messages.insert_one(message_data)
        
        return {"message": "Message sent", "message_id": message_data["id"]}
        
    except Exception as e:
        logger.error(f"Send message error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Get Conversation
@api_router.get("/dating/messages/{user_id}")
async def get_conversation(user_id: str, user_email: str = Cookie(None)):
    """Get conversation with a specific user"""
    try:
        if not user_email:
            raise HTTPException(status_code=401, detail="Not authenticated")
        
        my_profile = await db.dating_profiles.find_one({"email": user_email})
        if not my_profile:
            raise HTTPException(status_code=404, detail="Create your profile first")
        
        my_user_id = my_profile["user_id"]
        
        # Get all messages between users
        messages = await db.dating_messages.find({
            "$or": [
                {"sender_id": my_user_id, "receiver_id": user_id},
                {"sender_id": user_id, "receiver_id": my_user_id}
            ]
        }).sort("created_at", 1).to_list(length=None)
        
        # Mark messages as read
        await db.dating_messages.update_many(
            {"sender_id": user_id, "receiver_id": my_user_id, "read": False},
            {"$set": {"read": True}}
        )
        
        for msg in messages:
            msg["_id"] = str(msg["_id"])
        
        return {"messages": messages}
        
    except Exception as e:
        logger.error(f"Get conversation error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Block User
@api_router.post("/dating/block/{user_id}")
async def block_user(user_id: str, user_email: str = Cookie(None)):
    """Block a user"""
    try:
        if not user_email:
            raise HTTPException(status_code=401, detail="Not authenticated")
        
        my_profile = await db.dating_profiles.find_one({"email": user_email})
        if not my_profile:
            raise HTTPException(status_code=404, detail="Create your profile first")
        
        # Add to blocked list
        await db.dating_profiles.update_one(
            {"email": user_email},
            {"$addToSet": {"blocked_users": user_id}}
        )
        
        return {"message": "User blocked"}
        
    except Exception as e:
        logger.error(f"Block user error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Create Group
@api_router.post("/dating/groups")
async def create_dating_group(request: CreateGroupRequest, user_email: str = Cookie(None)):
    """Create a dating group"""
    try:
        if not user_email:
            raise HTTPException(status_code=401, detail="Not authenticated")
        
        my_profile = await db.dating_profiles.find_one({"email": user_email})
        if not my_profile:
            raise HTTPException(status_code=404, detail="Create your profile first")
        
        group_data = {
            "id": str(uuid.uuid4()),
            "creator_id": my_profile["user_id"],
            "members": [my_profile["user_id"]],
            "moderators": [my_profile["user_id"]],
            **request.dict(),
            "created_at": datetime.now(timezone.utc).isoformat(),
            "is_active": True
        }
        
        await db.dating_groups.insert_one(group_data)
        
        return {"message": "Group created", "group_id": group_data["id"]}
        
    except Exception as e:
        logger.error(f"Create group error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# YouTube API Integration
try:
    from googleapiclient.discovery import build
    from googleapiclient.errors import HttpError
    YOUTUBE_AVAILABLE = True
except ImportError:
    YOUTUBE_AVAILABLE = False
    logger.warning("YouTube API not available - install google-api-python-client")

# YouTube Search
@api_router.get("/youtube/search")
async def youtube_search(
    query: str,
    category: str = "all",  # all, music, trending
    max_results: int = 20
):
    """Search YouTube videos"""
    try:
        if not YOUTUBE_AVAILABLE:
            raise HTTPException(status_code=503, detail="YouTube API not available")
        
        # Get API key from environment (user will need to provide their own)
        api_key = os.environ.get("YOUTUBE_API_KEY", "")
        if not api_key:
            return {
                "videos": [],
                "message": "YouTube API key not configured. Using user uploads only."
            }
        
        youtube = build("youtube", "v3", developerKey=api_key, cache_discovery=False)
        
        # Build search parameters
        search_params = {
            "part": "snippet",
            "q": query,
            "type": "video",
            "maxResults": max_results,
            "videoEmbeddable": "true"
        }
        
        # Add category-specific filters
        if category == "music":
            search_params["videoCategoryId"] = "10"  # Music category
        
        request = youtube.search().list(**search_params)
        response = request.execute()
        
        videos = []
        for item in response.get("items", []):
            videos.append({
                "id": item["id"]["videoId"],
                "title": item["snippet"]["title"],
                "description": item["snippet"]["description"],
                "channel_name": item["snippet"]["channelTitle"],
                "channel_id": item["snippet"]["channelId"],
                "thumbnail": item["snippet"]["thumbnails"]["high"]["url"],
                "published_at": item["snippet"]["publishedAt"],
                "source": "youtube"
            })
        
        return {"videos": videos, "source": "youtube"}
        
    except HttpError as e:
        logger.error(f"YouTube API error: {str(e)}")
        if "quotaExceeded" in str(e):
            raise HTTPException(status_code=429, detail="YouTube API quota exceeded")
        raise HTTPException(status_code=400, detail="YouTube API error")
    except Exception as e:
        logger.error(f"YouTube search error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Get YouTube Video Details
@api_router.get("/youtube/video/{video_id}")
async def get_youtube_video(video_id: str):
    """Get YouTube video details"""
    try:
        if not YOUTUBE_AVAILABLE:
            raise HTTPException(status_code=503, detail="YouTube API not available")
        
        api_key = os.environ.get("YOUTUBE_API_KEY", "")
        if not api_key:
            raise HTTPException(status_code=503, detail="YouTube API key not configured")
        
        youtube = build("youtube", "v3", developerKey=api_key, cache_discovery=False)
        
        request = youtube.videos().list(
            part="snippet,statistics",
            id=video_id
        )
        response = request.execute()
        
        if not response.get("items"):
            raise HTTPException(status_code=404, detail="Video not found")
        
        item = response["items"][0]
        
        return {
            "id": video_id,
            "title": item["snippet"]["title"],
            "description": item["snippet"]["description"],
            "channel_name": item["snippet"]["channelTitle"],
            "channel_id": item["snippet"]["channelId"],
            "thumbnail": item["snippet"]["thumbnails"]["high"]["url"],
            "view_count": int(item["statistics"].get("viewCount", 0)),
            "like_count": int(item["statistics"].get("likeCount", 0)),
            "comment_count": int(item["statistics"].get("commentCount", 0)),
            "source": "youtube"
        }
        
    except Exception as e:
        logger.error(f"YouTube video details error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

            "created_at": datetime.now(timezone.utc).isoformat(),
            "is_active": True
        }
        
        await db.dating_groups.insert_one(group_data)
        
        return {"message": "Group created", "group_id": group_data["id"]}
        
    except Exception as e:
        logger.error(f"Create group error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# ==========================================
# TRIBE TV - Complete Video Platform
# ==========================================

# Video upload directory
VIDEO_UPLOAD_DIR = ROOT_DIR / "uploads" / "videos"
VIDEO_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

# Tribe TV Models
class VideoUpload(BaseModel):
    title: str
    description: str
    category: str  # drama, comedy, action, kids, sports, political, news
    thumbnail_url: Optional[str] = None
    duration: Optional[int] = None  # in seconds
    
class VideoComment(BaseModel):
    video_id: str
    comment: str

# Upload Video
@api_router.post("/tv/upload")
async def upload_video(
    title: str = Form(...),
    description: str = Form(...),
    category: str = Form(...),
    file: UploadFile = File(...),
    user_email: str = Cookie(None)
):
    """Upload a video to Tribe TV - Requires user account"""
    try:
        # Require authentication
        if not user_email:
            raise HTTPException(status_code=401, detail="Please create an account or login to upload videos")
        
        # Get user info
        user = await db.users.find_one({"email": user_email})
        if not user:
            raise HTTPException(status_code=404, detail="User not found. Please create an account.")
        
        user_id = user["id"]
        user_name = user.get("name", "User")
        
        # Create or get user's channel
        channel = await db.tv_channels.find_one({"user_id": user_id})
        if not channel:
            channel = {
                "id": str(uuid.uuid4()),
                "user_id": user_id,
                "channel_name": user_name,
                "description": "",
                "subscribers": 0,
                "total_views": 0,
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.tv_channels.insert_one(channel)
        
        # Validate file type
        if not file.content_type.startswith('video/'):
            raise HTTPException(status_code=400, detail="Only video files are allowed")
        
        # Generate unique filename
        video_id = str(uuid.uuid4())
        file_extension = file.filename.split('.')[-1] if '.' in file.filename else 'mp4'
        filename = f"{video_id}.{file_extension}"
        file_path = VIDEO_UPLOAD_DIR / filename
        
        # Save video file
        with open(file_path, "wb") as f:
            content = await file.read()
            f.write(content)
        
        # Create video document
        video_data = {
            "id": video_id,
            "title": title,
            "description": description,
            "category": category,
            "filename": filename,
            "file_path": str(file_path),
            "file_size": len(content),
            "uploader_id": user_id,
            "uploader_name": user_name,
            "channel_id": channel["id"],
            "views": 0,
            "likes": 0,
            "liked_by": [],  # List of user IDs who liked
            "dislikes": 0,
            "comments_count": 0,
            "thumbnail_url": None,
            "duration": 0,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "is_live": False
        }
        
        await db.tribe_tv_videos.insert_one(video_data)
        
        return {"message": "Video uploaded successfully", "video_id": video_id, "channel_id": channel["id"]}
        
    except Exception as e:
        logger.error(f"Video upload error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Get Videos by Category
@api_router.get("/tv/videos")
async def get_videos(category: Optional[str] = None, search: Optional[str] = None, limit: int = 20, offset: int = 0):
    """Get videos from Tribe TV"""
    try:
        query = {}
        
        if category:
            query["category"] = category
        
        if search:
            query["$or"] = [
                {"title": {"$regex": search, "$options": "i"}},
                {"description": {"$regex": search, "$options": "i"}}
            ]
        
        videos = await db.tribe_tv_videos.find(query).sort("created_at", -1).skip(offset).limit(limit).to_list(length=limit)
        
        for video in videos:
            video["_id"] = str(video["_id"])
        
        return {"videos": videos, "count": len(videos)}
        
    except Exception as e:
        logger.error(f"Get videos error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Stream Video
@api_router.get("/tv/stream/{video_id}")
async def stream_video(video_id: str):
    """Stream a video"""
    try:
        video = await db.tribe_tv_videos.find_one({"id": video_id})
        if not video:
            raise HTTPException(status_code=404, detail="Video not found")
        
        file_path = Path(video["file_path"])
        if not file_path.exists():
            raise HTTPException(status_code=404, detail="Video file not found")
        
        # Increment view count
        await db.tribe_tv_videos.update_one(
            {"id": video_id},
            {"$inc": {"views": 1}}
        )
        
        return FileResponse(file_path, media_type="video/mp4")
        
    except Exception as e:
        logger.error(f"Stream video error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Like Video
@api_router.post("/tv/like/{video_id}")
async def like_video(video_id: str, user_email: str = Cookie(None)):
    """Like a video"""
    try:
        if not user_email:
            raise HTTPException(status_code=401, detail="Please login to like videos")
        
        user = await db.users.find_one({"email": user_email})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        
        user_id = user["id"]
        
        # Check if already liked
        video = await db.tribe_tv_videos.find_one({"id": video_id})
        if user_id in video.get("liked_by", []):
            # Unlike
            await db.tribe_tv_videos.update_one(
                {"id": video_id},
                {
                    "$pull": {"liked_by": user_id},
                    "$inc": {"likes": -1}
                }
            )
            return {"message": "Like removed", "liked": False}
        else:
            # Like
            await db.tribe_tv_videos.update_one(
                {"id": video_id},
                {
                    "$addToSet": {"liked_by": user_id},
                    "$inc": {"likes": 1}
                }
            )
            return {"message": "Video liked", "liked": True}
    except Exception as e:
        logger.error(f"Like video error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Subscribe to Channel
@api_router.post("/tv/subscribe/{channel_id}")
async def subscribe_channel(channel_id: str, user_email: str = Cookie(None)):
    """Subscribe to a channel"""
    try:
        if not user_email:
            raise HTTPException(status_code=401, detail="Please login to subscribe")
        
        user = await db.users.find_one({"email": user_email})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        
        user_id = user["id"]
        
        # Check if already subscribed
        subscription = await db.tv_subscriptions.find_one({
            "user_id": user_id,
            "channel_id": channel_id
        })
        
        if subscription:
            # Unsubscribe
            await db.tv_subscriptions.delete_one({
                "user_id": user_id,
                "channel_id": channel_id
            })
            await db.tv_channels.update_one(
                {"id": channel_id},
                {"$inc": {"subscribers": -1}}
            )
            return {"message": "Unsubscribed", "subscribed": False}
        else:
            # Subscribe
            sub_data = {
                "id": str(uuid.uuid4()),
                "user_id": user_id,
                "channel_id": channel_id,
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            await db.tv_subscriptions.insert_one(sub_data)
            await db.tv_channels.update_one(
                {"id": channel_id},
                {"$inc": {"subscribers": 1}}
            )
            return {"message": "Subscribed", "subscribed": True}
    except Exception as e:
        logger.error(f"Subscribe error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Get Channel Info
@api_router.get("/tv/channel/{channel_id}")
async def get_channel(channel_id: str, user_email: str = Cookie(None)):
    """Get channel information"""
    try:
        channel = await db.tv_channels.find_one({"id": channel_id})
        if not channel:
            raise HTTPException(status_code=404, detail="Channel not found")
        
        channel["_id"] = str(channel["_id"])
        
        # Get channel's videos
        videos = await db.tribe_tv_videos.find({"channel_id": channel_id}).sort("created_at", -1).to_list(length=20)
        for video in videos:
            video["_id"] = str(video["_id"])
        
        channel["videos"] = videos
        
        # Check if user is subscribed
        is_subscribed = False
        if user_email:
            user = await db.users.find_one({"email": user_email})
            if user:
                subscription = await db.tv_subscriptions.find_one({
                    "user_id": user["id"],
                    "channel_id": channel_id
                })
                is_subscribed = subscription is not None
        
        channel["is_subscribed"] = is_subscribed
        
        return {"channel": channel}
    except Exception as e:
        logger.error(f"Get channel error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Check if user is subscribed
@api_router.get("/tv/subscribed/{channel_id}")
async def check_subscription(channel_id: str, user_email: str = Cookie(None)):
    """Check if user is subscribed to channel"""
    try:
        if not user_email:
            return {"subscribed": False}
        
        user = await db.users.find_one({"email": user_email})
        if not user:
            return {"subscribed": False}
        
        subscription = await db.tv_subscriptions.find_one({
            "user_id": user["id"],
            "channel_id": channel_id
        })
        
        return {"subscribed": subscription is not None}
    except Exception as e:
        logger.error(f"Check subscription error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Add Comment
@api_router.post("/tv/comment")
async def add_comment(request: VideoComment, user_email: str = Cookie(None)):
    """Add a comment to a video"""
    try:
        user_id = "guest"
        user_name = "Guest User"
        
        if user_email:
            user = await db.users.find_one({"email": user_email})
            if user:
                user_id = user["id"]
                user_name = user.get("name", "User")
        
        comment_data = {
            "id": str(uuid.uuid4()),
            "video_id": request.video_id,
            "user_id": user_id,
            "user_name": user_name,
            "comment": request.comment,
            "likes": 0,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        
        await db.tribe_tv_comments.insert_one(comment_data)
        
        # Increment comments count
        await db.tribe_tv_videos.update_one(
            {"id": request.video_id},
            {"$inc": {"comments_count": 1}}
        )
        
        return {"message": "Comment added"}
    except Exception as e:
        logger.error(f"Add comment error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Get Comments
@api_router.get("/tv/comments/{video_id}")
async def get_comments(video_id: str):
    """Get comments for a video"""
    try:
        comments = await db.tribe_tv_comments.find({"video_id": video_id}).sort("created_at", -1).to_list(length=100)
        
        for comment in comments:
            comment["_id"] = str(comment["_id"])
        
        return {"comments": comments}
    except Exception as e:
        logger.error(f"Get comments error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# ==========================================
# AI HELP BOT
# ==========================================

class HelpBotQuery(BaseModel):
    question: str
    context: Optional[str] = None  # usage, technical, dating, general

@api_router.post("/help/ask")
async def help_bot_ask(request: HelpBotQuery):
    """AI-powered help bot"""
    try:
        # Build context-specific system prompt
        system_prompts = {
            "usage": "You are a helpful assistant for Tribe AI platform. Help users understand how to use features like Alpha Chat, Image Generator, Tribe Dating, Tribe TV, etc. Be friendly and concise.",
            "technical": "You are a technical support assistant for Tribe AI. Help troubleshoot errors, login issues, bugs, and technical problems. Provide step-by-step solutions.",
            "dating": "You are a support assistant for Tribe Dating. Help users with profile creation, matching, messaging, safety features, and dating etiquette. Be professional and supportive.",
            "general": "You are a helpful AI assistant for Tribe AI platform. Answer questions about features, troubleshoot issues, and provide guidance. Be friendly and helpful."
        }
        
        system_prompt = system_prompts.get(request.context, system_prompts["general"])
        
        # Use Emergent LLM for intelligent responses
        llm = LlmChat(api_key=EMERGENT_LLM_KEY, model="gpt-5-mini")
        
        messages = [
            UserMessage(content=system_prompt),
            UserMessage(content=f"User Question: {request.question}")
        ]
        
        response = llm.send_messages(messages)
        
        return {"response": response.content, "context": request.context or "general"}
        
    except Exception as e:
        logger.error(f"Help bot error: {str(e)}")
        # Fallback response
        return {
            "response": "I'm here to help! Could you please rephrase your question or contact support@tribe.ai for assistance?",
            "context": "error"
        }

# ==========================================
# ENHANCED ALPHA CHAT (with coding abilities)
# ==========================================

class EnhancedChatRequest(BaseModel):
    message: str
    mode: str = "normal"  # normal, code, debug, analyze
    code: Optional[str] = None
    language: Optional[str] = None
    session_id: str

@api_router.post("/chat/enhanced")
async def enhanced_alpha_chat(request: EnhancedChatRequest, user_email: str = Cookie(None)):
    """Enhanced Alpha Chat with full coding abilities"""
    try:
        # Build mode-specific system prompt
        mode_prompts = {
            "normal": "You are Alpha, an intelligent AI assistant. Help the user with any questions or tasks.",
            "code": "You are Alpha, an expert programmer. Generate high-quality code, explain it clearly, and follow best practices. Support all programming languages.",
            "debug": "You are Alpha, a debugging expert. Analyze code, identify bugs, explain the issue, and provide fixes. Be thorough and clear.",
            "analyze": "You are Alpha, a code analyst. Review code quality, architecture, performance, and security. Provide detailed insights and recommendations."
        }
        
        system_prompt = mode_prompts.get(request.mode, mode_prompts["normal"])
        
        # Get conversation history
        session_history = await db.chat_history.find(
            {"session_id": request.session_id}
        ).sort("timestamp", 1).limit(10).to_list(length=10)
        
        # Use GPT-5 for enhanced capabilities
        llm = LlmChat(api_key=EMERGENT_LLM_KEY, model="gpt-5")
        
        messages = [UserMessage(content=system_prompt)]
        
        # Add conversation history
        for msg in session_history:
            messages.append(UserMessage(content=f"{msg['role']}: {msg['content']}"))
        
        # Add current message with code context if provided
        current_msg = request.message
        if request.code:
            current_msg = f"Code ({request.language or 'unknown'}):\n```\n{request.code}\n```\n\nQuestion: {request.message}"
        
        messages.append(UserMessage(content=f"User: {current_msg}"))
        
        response = llm.send_messages(messages)
        
        # Save to history
        await db.chat_history.insert_one({
            "session_id": request.session_id,
            "role": "user",
            "content": request.message,
            "mode": request.mode,
            "timestamp": datetime.now(timezone.utc).isoformat()
        })
        
        await db.chat_history.insert_one({
            "session_id": request.session_id,
            "role": "assistant",
            "content": response.content,
            "mode": request.mode,
            "timestamp": datetime.now(timezone.utc).isoformat()
        })
        
        return {
            "response": response.content,
            "mode": request.mode,
            "session_id": request.session_id
        }
        
    except Exception as e:
        logger.error(f"Enhanced chat error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

        my_profile = await db.dating_profiles.find_one({"email": user_email})
        if not my_profile:
            raise HTTPException(status_code=404, detail="Create your profile first")
        
        group_data = {
            "id": str(uuid.uuid4()),
            "creator_id": my_profile["user_id"],
            "members": [my_profile["user_id"]],
            "moderators": [my_profile["user_id"]],
            **request.dict(),
            "created_at": datetime.now(timezone.utc).isoformat(),
            "is_active": True
        }
        
        await db.dating_groups.insert_one(group_data)
        
        return {"message": "Group created", "group_id": group_data["id"]}
        
    except Exception as e:
        logger.error(f"Create group error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Get Groups
@api_router.get("/dating/groups")
async def get_dating_groups(religious_section: Optional[str] = None):
    """Get all active groups"""
    try:
        query = {"is_active": True}
        if religious_section:
            query["religious_section"] = religious_section
        
        groups = await db.dating_groups.find(query).to_list(length=100)
        
        for group in groups:
            group["_id"] = str(group["_id"])
            group["member_count"] = len(group.get("members", []))
        
        return {"groups": groups}
        
    except Exception as e:
        logger.error(f"Get groups error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Join Group
@api_router.post("/dating/groups/{group_id}/join")
async def join_dating_group(group_id: str, user_email: str = Cookie(None)):
    """Join a group"""
    try:
        if not user_email:
            raise HTTPException(status_code=401, detail="Not authenticated")
        
        my_profile = await db.dating_profiles.find_one({"email": user_email})
        if not my_profile:
            raise HTTPException(status_code=404, detail="Create your profile first")
        
        await db.dating_groups.update_one(
            {"id": group_id},
            {"$addToSet": {"members": my_profile["user_id"]}}
        )
        
        return {"message": "Joined group"}
        
    except Exception as e:
        logger.error(f"Join group error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Send Group Message
@api_router.post("/dating/groups/{group_id}/messages")
async def send_group_message(group_id: str, message: str = Form(...), user_email: str = Cookie(None)):
    """Send a message to a group"""
    try:
        if not user_email:
            raise HTTPException(status_code=401, detail="Not authenticated")
        
        my_profile = await db.dating_profiles.find_one({"email": user_email})
        if not my_profile:
            raise HTTPException(status_code=404, detail="Create your profile first")
        
        # Check if user is a member
        group = await db.dating_groups.find_one({"id": group_id})
        if not group or my_profile["user_id"] not in group.get("members", []):
            raise HTTPException(status_code=403, detail="You must be a member to post")
        
        message_data = {
            "id": str(uuid.uuid4()),
            "group_id": group_id,
            "sender_id": my_profile["user_id"],
            "message": message,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        
        await db.group_messages.insert_one(message_data)
        
        return {"message": "Message sent"}
        
    except Exception as e:
        logger.error(f"Send group message error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Get Group Messages
@api_router.get("/dating/groups/{group_id}/messages")
async def get_group_messages(group_id: str):
    """Get messages from a group"""
    try:
        messages = await db.group_messages.find({"group_id": group_id}).sort("created_at", -1).limit(50).to_list(length=50)
        
        for msg in messages:
            msg["_id"] = str(msg["_id"])
            # Get sender profile
            sender = await db.dating_profiles.find_one({"user_id": msg["sender_id"]})
            if sender:
                msg["sender_name"] = sender.get("display_name", "Unknown")
        
        return {"messages": list(reversed(messages))}
        
    except Exception as e:
        logger.error(f"Get group messages error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Create Event
@api_router.post("/dating/events")
async def create_dating_event(request: CreateEventRequest, user_email: str = Cookie(None)):
    """Create an event/party"""
    try:
        if not user_email:
            raise HTTPException(status_code=401, detail="Not authenticated")
        
        my_profile = await db.dating_profiles.find_one({"email": user_email})
        if not my_profile:
            raise HTTPException(status_code=404, detail="Create your profile first")
        
        event_data = {
            "id": str(uuid.uuid4()),
            "creator_id": my_profile["user_id"],
            "attendees": [my_profile["user_id"]],
            **request.dict(),
            "date_time": request.date_time.isoformat(),
            "created_at": datetime.now(timezone.utc).isoformat(),
            "expires_at": (datetime.now(timezone.utc) + timedelta(weeks=2)).isoformat(),
            "is_active": True
        }
        
        await db.dating_events.insert_one(event_data)
        
        return {"message": "Event created", "event_id": event_data["id"]}
        
    except Exception as e:
        logger.error(f"Create event error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# Get Events
@api_router.get("/dating/events")
async def get_dating_events(religious_section: Optional[str] = None, city: Optional[str] = None):
    """Get all active events"""
    try:
        # Auto-delete expired events
        await db.dating_events.delete_many({
            "expires_at": {"$lt": datetime.now(timezone.utc).isoformat()}
        })
        
        query = {"is_active": True}
        if religious_section:
            query["religious_section"] = religious_section
        if city:
            query["city"] = {"$regex": city, "$options": "i"}
        
        events = await db.dating_events.find(query).sort("date_time", 1).to_list(length=100)
        
        for event in events:
            event["_id"] = str(event["_id"])
            event["attendee_count"] = len(event.get("attendees", []))
            # Get creator info
            creator = await db.dating_profiles.find_one({"user_id": event["creator_id"]})
            if creator:
                event["creator_name"] = creator.get("display_name", "Unknown")
        
        return {"events": events}
        
    except Exception as e:
        logger.error(f"Get events error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

# RSVP to Event
@api_router.post("/dating/events/{event_id}/rsvp")
async def rsvp_to_event(event_id: str, user_email: str = Cookie(None)):
    """RSVP to an event"""
    try:
        if not user_email:
            raise HTTPException(status_code=401, detail="Not authenticated")
        
        my_profile = await db.dating_profiles.find_one({"email": user_email})
        if not my_profile:
            raise HTTPException(status_code=404, detail="Create your profile first")
        
        event = await db.dating_events.find_one({"id": event_id})
        if not event:
            raise HTTPException(status_code=404, detail="Event not found")
        
        # Check max attendees
        if event.get("max_attendees") and len(event.get("attendees", [])) >= event["max_attendees"]:
            raise HTTPException(status_code=400, detail="Event is full")
        
        await db.dating_events.update_one(
            {"id": event_id},
            {"$addToSet": {"attendees": my_profile["user_id"]}}
        )
        
        return {"message": "RSVP confirmed"}
        
    except Exception as e:
        logger.error(f"RSVP event error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))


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