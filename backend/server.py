"""WorkLink Backend - FastAPI + MongoDB
Multi-role marketplace for trades/services with AI matching, chat, payments."""
from fastapi import FastAPI, APIRouter, HTTPException, Depends, status, WebSocket, WebSocketDisconnect, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Literal
from datetime import datetime, timezone, timedelta
from pathlib import Path
import os
import uuid
import logging
import asyncio
import json
import bcrypt
import jwt as pyjwt
from emergentintegrations.llm.chat import LlmChat, UserMessage

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

MONGO_URL = os.environ['MONGO_URL']
DB_NAME = os.environ['DB_NAME']
JWT_SECRET = os.environ['JWT_SECRET_KEY']
JWT_ALG = os.environ['JWT_ALGORITHM']
JWT_EXP_MIN = int(os.environ['JWT_ACCESS_TOKEN_EXPIRE_MINUTES'])
EMERGENT_LLM_KEY = os.environ['EMERGENT_LLM_KEY']

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

app = FastAPI(title="WorkLink API")
api = APIRouter(prefix="/api")
security = HTTPBearer(auto_error=False)
log = logging.getLogger("worklink")
logging.basicConfig(level=logging.INFO)

# ---------- Models ----------
Role = Literal["client", "worker", "admin"]

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: Role = "client"
    phone: Optional[str] = None
    language: str = "en"

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class WorkerProfile(BaseModel):
    category: str
    skills: List[str] = []
    experience_years: int = 0
    bio: str = ""
    hourly_rate: float = 0
    city: str = ""
    available: bool = True
    portfolio: List[str] = []  # base64 images
    certifications: List[str] = []
    avatar: Optional[str] = None  # base64

class UserPublic(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    phone: Optional[str] = None
    language: str = "en"
    created_at: str
    worker_profile: Optional[Dict] = None
    avatar: Optional[str] = None
    rating_avg: float = 0
    rating_count: int = 0

class JobCreate(BaseModel):
    title: str
    description: str
    category: str
    budget: float
    city: str
    address: str = ""
    images: List[str] = []
    urgency: Literal["low", "normal", "urgent"] = "normal"

class BidCreate(BaseModel):
    job_id: str
    amount: float
    message: str = ""
    estimated_days: int = 1

class BookingCreate(BaseModel):
    worker_id: str
    job_title: str
    description: str
    scheduled_date: str  # ISO
    city: str
    estimated_amount: float

class MessageCreate(BaseModel):
    conversation_id: str
    content: str
    type: Literal["text", "image"] = "text"

class ReviewCreate(BaseModel):
    worker_id: str
    booking_id: str
    rating: int  # 1-5
    comment: str = ""

class PaymentCreate(BaseModel):
    booking_id: str
    amount: float
    method: Literal["stripe", "paypal", "card", "apple_pay", "google_pay", "bank_transfer"]

# ---------- Helpers ----------
def now_iso():
    return datetime.now(timezone.utc).isoformat()

def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()

def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except Exception:
        return False

def make_token(user_id: str, role: str) -> str:
    payload = {
        "sub": user_id,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=JWT_EXP_MIN),
        "iat": datetime.now(timezone.utc),
    }
    return pyjwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)

def decode_token(token: str) -> dict:
    return pyjwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])

async def current_user(creds: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    if not creds:
        raise HTTPException(401, "Missing token")
    try:
        payload = decode_token(creds.credentials)
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "hashed_password": 0})
        if not user:
            raise HTTPException(401, "User not found")
        return user
    except pyjwt.PyJWTError:
        raise HTTPException(401, "Invalid token")

def require_role(*roles: str):
    async def checker(user=Depends(current_user)):
        if user["role"] not in roles:
            raise HTTPException(403, "Forbidden")
        return user
    return checker

def user_public(u: dict) -> dict:
    u.pop("hashed_password", None)
    u.pop("_id", None)
    return u

# ---------- Auth ----------
@api.post("/auth/register")
async def register(payload: UserCreate):
    if await db.users.find_one({"email": payload.email}):
        raise HTTPException(400, "Email already registered")
    uid = str(uuid.uuid4())
    doc = {
        "id": uid,
        "email": payload.email,
        "hashed_password": hash_password(payload.password),
        "full_name": payload.full_name,
        "role": payload.role,
        "phone": payload.phone,
        "language": payload.language,
        "created_at": now_iso(),
        "avatar": None,
        "rating_avg": 0,
        "rating_count": 0,
        "worker_profile": None,
    }
    if payload.role == "worker":
        doc["worker_profile"] = {
            "category": "general", "skills": [], "experience_years": 0,
            "bio": "", "hourly_rate": 0, "city": "", "available": True,
            "portfolio": [], "certifications": [],
        }
    await db.users.insert_one(doc)
    token = make_token(uid, payload.role)
    return {"access_token": token, "token_type": "bearer", "user": user_public(doc)}

@api.post("/auth/login")
async def login(payload: UserLogin):
    user = await db.users.find_one({"email": payload.email})
    if not user or not verify_password(payload.password, user["hashed_password"]):
        raise HTTPException(401, "Invalid credentials")
    token = make_token(user["id"], user["role"])
    return {"access_token": token, "token_type": "bearer", "user": user_public(user)}

@api.get("/auth/me")
async def me(user=Depends(current_user)):
    return user

@api.put("/auth/me")
async def update_me(updates: dict, user=Depends(current_user)):
    allowed = {"full_name", "phone", "language", "avatar", "worker_profile"}
    update_doc = {k: v for k, v in updates.items() if k in allowed}
    if update_doc:
        await db.users.update_one({"id": user["id"]}, {"$set": update_doc})
    new_user = await db.users.find_one({"id": user["id"]}, {"_id": 0, "hashed_password": 0})
    return new_user

# ---------- Categories ----------
CATEGORIES = [
    {"id": "construction", "name_en": "Construction", "name_ar": "البناء", "name_ur": "تعمیرات", "icon": "construct"},
    {"id": "plumbing", "name_en": "Plumbing", "name_ar": "السباكة", "name_ur": "پلمبنگ", "icon": "water"},
    {"id": "electrical", "name_en": "Electrical", "name_ar": "كهرباء", "name_ur": "بجلی", "icon": "flash"},
    {"id": "carpentry", "name_en": "Carpentry", "name_ar": "نجارة", "name_ur": "بڑھئی", "icon": "hammer"},
    {"id": "painting", "name_en": "Painting", "name_ar": "دهان", "name_ur": "پینٹنگ", "icon": "brush"},
    {"id": "maintenance", "name_en": "Maintenance", "name_ar": "صيانة", "name_ur": "دیکھ بھال", "icon": "build"},
    {"id": "cleaning", "name_en": "Cleaning", "name_ar": "تنظيف", "name_ur": "صفائی", "icon": "sparkles"},
    {"id": "hvac", "name_en": "HVAC", "name_ar": "تكييف", "name_ur": "اے سی", "icon": "snow"},
    {"id": "landscaping", "name_en": "Landscaping", "name_ar": "تنسيق حدائق", "name_ur": "باغبانی", "icon": "leaf"},
    {"id": "interior", "name_en": "Interior Design", "name_ar": "تصميم داخلي", "name_ur": "انٹیریر ڈیزائن", "icon": "color-palette"},
    {"id": "transport", "name_en": "Transport", "name_ar": "نقل", "name_ur": "نقل و حمل", "icon": "car"},
    {"id": "welding", "name_en": "Welding", "name_ar": "لحام", "name_ur": "ویلڈنگ", "icon": "flame"},
    {"id": "general", "name_en": "General Labor", "name_ar": "عمالة عامة", "name_ur": "عام مزدوری", "icon": "people"},
]

@api.get("/categories")
async def list_categories():
    return CATEGORIES

# ---------- Workers ----------
@api.get("/workers")
async def list_workers(category: Optional[str] = None, city: Optional[str] = None,
                       min_rating: float = 0, q: Optional[str] = None, limit: int = 50):
    query = {"role": "worker"}
    if category:
        query["worker_profile.category"] = category
    if city:
        query["worker_profile.city"] = {"$regex": city, "$options": "i"}
    if min_rating:
        query["rating_avg"] = {"$gte": min_rating}
    if q:
        query["$or"] = [
            {"full_name": {"$regex": q, "$options": "i"}},
            {"worker_profile.skills": {"$regex": q, "$options": "i"}},
            {"worker_profile.bio": {"$regex": q, "$options": "i"}},
        ]
    cursor = db.users.find(query, {"_id": 0, "hashed_password": 0}).limit(limit)
    workers = await cursor.to_list(length=limit)
    return workers

@api.get("/workers/{worker_id}")
async def get_worker(worker_id: str):
    w = await db.users.find_one({"id": worker_id, "role": "worker"}, {"_id": 0, "hashed_password": 0})
    if not w:
        raise HTTPException(404, "Worker not found")
    reviews = await db.reviews.find({"worker_id": worker_id}, {"_id": 0}).sort("created_at", -1).limit(20).to_list(20)
    w["reviews"] = reviews
    return w

# ---------- Jobs ----------
@api.post("/jobs")
async def post_job(payload: JobCreate, user=Depends(require_role("client", "admin"))):
    doc = {
        "id": str(uuid.uuid4()),
        "client_id": user["id"],
        "client_name": user["full_name"],
        **payload.dict(),
        "status": "open",
        "created_at": now_iso(),
        "assigned_worker_id": None,
        "bids_count": 0,
    }
    await db.jobs.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.get("/jobs")
async def list_jobs(category: Optional[str] = None, status_filter: Optional[str] = None,
                    client_id: Optional[str] = None, city: Optional[str] = None, limit: int = 50):
    q = {}
    if category:
        q["category"] = category
    if status_filter:
        q["status"] = status_filter
    if client_id:
        q["client_id"] = client_id
    if city:
        q["city"] = {"$regex": city, "$options": "i"}
    jobs = await db.jobs.find(q, {"_id": 0}).sort("created_at", -1).limit(limit).to_list(limit)
    return jobs

@api.get("/jobs/{job_id}")
async def get_job(job_id: str):
    job = await db.jobs.find_one({"id": job_id}, {"_id": 0})
    if not job:
        raise HTTPException(404, "Job not found")
    bids = await db.bids.find({"job_id": job_id}, {"_id": 0}).sort("created_at", -1).to_list(100)
    job["bids"] = bids
    return job

@api.post("/jobs/{job_id}/bid")
async def place_bid(job_id: str, payload: BidCreate, user=Depends(require_role("worker"))):
    job = await db.jobs.find_one({"id": job_id})
    if not job:
        raise HTTPException(404, "Job not found")
    if job["status"] != "open":
        raise HTTPException(400, "Job not open for bids")
    doc = {
        "id": str(uuid.uuid4()),
        "job_id": job_id,
        "worker_id": user["id"],
        "worker_name": user["full_name"],
        "worker_avatar": user.get("avatar"),
        "worker_rating": user.get("rating_avg", 0),
        "amount": payload.amount,
        "message": payload.message,
        "estimated_days": payload.estimated_days,
        "status": "pending",
        "created_at": now_iso(),
    }
    await db.bids.insert_one(doc)
    await db.jobs.update_one({"id": job_id}, {"$inc": {"bids_count": 1}})
    doc.pop("_id", None)
    return doc

@api.post("/jobs/{job_id}/accept-bid/{bid_id}")
async def accept_bid(job_id: str, bid_id: str, user=Depends(require_role("client", "admin"))):
    job = await db.jobs.find_one({"id": job_id})
    if not job or (user["role"] != "admin" and job["client_id"] != user["id"]):
        raise HTTPException(403, "Not your job")
    if job["status"] != "open":
        raise HTTPException(400, "Job is no longer open; a bid was already accepted")
    bid = await db.bids.find_one({"id": bid_id, "job_id": job_id})
    if not bid:
        raise HTTPException(404, "Bid not found")
    await db.jobs.update_one({"id": job_id}, {"$set": {
        "status": "accepted", "assigned_worker_id": bid["worker_id"], "final_amount": bid["amount"]
    }})
    await db.bids.update_one({"id": bid_id}, {"$set": {"status": "accepted"}})
    # auto-create booking
    booking = {
        "id": str(uuid.uuid4()),
        "client_id": user["id"],
        "client_name": user["full_name"],
        "worker_id": bid["worker_id"],
        "worker_name": bid["worker_name"],
        "job_id": job_id,
        "job_title": job["title"],
        "description": job["description"],
        "city": job["city"],
        "scheduled_date": now_iso(),
        "amount": bid["amount"],
        "status": "accepted",
        "payment_status": "pending",
        "created_at": now_iso(),
    }
    await db.bookings.insert_one(booking)
    booking.pop("_id", None)
    return {"job_id": job_id, "booking": booking}

@api.post("/jobs/{job_id}/status")
async def update_job_status(job_id: str, status_val: str = Query(...), user=Depends(current_user)):
    job = await db.jobs.find_one({"id": job_id})
    if not job:
        raise HTTPException(404)
    if user["role"] not in ("admin",) and user["id"] not in (job.get("client_id"), job.get("assigned_worker_id")):
        raise HTTPException(403)
    await db.jobs.update_one({"id": job_id}, {"$set": {"status": status_val}})
    return {"ok": True, "status": status_val}

# ---------- Bookings ----------
@api.post("/bookings")
async def create_booking(payload: BookingCreate, user=Depends(require_role("client"))):
    worker = await db.users.find_one({"id": payload.worker_id, "role": "worker"})
    if not worker:
        raise HTTPException(404, "Worker not found")
    doc = {
        "id": str(uuid.uuid4()),
        "client_id": user["id"],
        "client_name": user["full_name"],
        "worker_id": payload.worker_id,
        "worker_name": worker["full_name"],
        "job_id": None,
        "job_title": payload.job_title,
        "description": payload.description,
        "city": payload.city,
        "scheduled_date": payload.scheduled_date,
        "amount": payload.estimated_amount,
        "status": "pending",
        "payment_status": "pending",
        "created_at": now_iso(),
    }
    await db.bookings.insert_one(doc)
    doc.pop("_id", None)
    return doc

@api.get("/bookings")
async def list_bookings(user=Depends(current_user)):
    if user["role"] == "admin":
        q = {}
    elif user["role"] == "worker":
        q = {"worker_id": user["id"]}
    else:
        q = {"client_id": user["id"]}
    items = await db.bookings.find(q, {"_id": 0}).sort("created_at", -1).to_list(200)
    return items

@api.post("/bookings/{booking_id}/status")
async def booking_status(booking_id: str, status_val: str = Query(...), user=Depends(current_user)):
    b = await db.bookings.find_one({"id": booking_id})
    if not b:
        raise HTTPException(404)
    if user["role"] != "admin" and user["id"] not in (b["client_id"], b["worker_id"]):
        raise HTTPException(403)
    await db.bookings.update_one({"id": booking_id}, {"$set": {"status": status_val}})
    return {"ok": True}

# ---------- Reviews ----------
@api.post("/reviews")
async def post_review(payload: ReviewCreate, user=Depends(require_role("client"))):
    if payload.rating < 1 or payload.rating > 5:
        raise HTTPException(400, "Rating 1-5")
    doc = {
        "id": str(uuid.uuid4()),
        "worker_id": payload.worker_id,
        "client_id": user["id"],
        "client_name": user["full_name"],
        "client_avatar": user.get("avatar"),
        "booking_id": payload.booking_id,
        "rating": payload.rating,
        "comment": payload.comment,
        "created_at": now_iso(),
    }
    await db.reviews.insert_one(doc)
    # update worker rating avg
    cursor = db.reviews.find({"worker_id": payload.worker_id}, {"rating": 1})
    ratings = [r["rating"] async for r in cursor]
    avg = sum(ratings) / len(ratings) if ratings else 0
    await db.users.update_one({"id": payload.worker_id}, {"$set": {
        "rating_avg": round(avg, 2), "rating_count": len(ratings)
    }})
    doc.pop("_id", None)
    return doc

@api.get("/reviews/{worker_id}")
async def get_reviews(worker_id: str):
    items = await db.reviews.find({"worker_id": worker_id}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return items

# ---------- Chat ----------
def conv_id(a: str, b: str) -> str:
    return "::".join(sorted([a, b]))

@api.get("/conversations")
async def list_conversations(user=Depends(current_user)):
    cursor = db.messages.find(
        {"$or": [{"sender_id": user["id"]}, {"recipient_id": user["id"]}]},
        {"_id": 0}
    ).sort("created_at", -1)
    msgs = await cursor.to_list(1000)
    seen = {}
    for m in msgs:
        cid = m["conversation_id"]
        if cid not in seen:
            other_id = m["recipient_id"] if m["sender_id"] == user["id"] else m["sender_id"]
            seen[cid] = {"conversation_id": cid, "last_message": m["content"],
                         "last_time": m["created_at"], "other_id": other_id}
    # enrich with other user info (batched to avoid N+1 queries)
    other_ids = list({c["other_id"] for c in seen.values()})
    users_map = {}
    if other_ids:
        async for u in db.users.find(
            {"id": {"$in": other_ids}},
            {"_id": 0, "full_name": 1, "avatar": 1, "role": 1, "id": 1},
        ):
            users_map[u["id"]] = u
    out = []
    for c in seen.values():
        other = users_map.get(c["other_id"])
        if other:
            c["other_name"] = other["full_name"]
            c["other_avatar"] = other.get("avatar")
            c["other_role"] = other["role"]
        out.append(c)
    return out

@api.get("/messages/{other_user_id}")
async def get_messages(other_user_id: str, user=Depends(current_user)):
    cid = conv_id(user["id"], other_user_id)
    msgs = await db.messages.find({"conversation_id": cid}, {"_id": 0}).sort("created_at", 1).to_list(500)
    return msgs

@api.post("/messages")
async def send_message_rest(recipient_id: str, content: str, user=Depends(current_user)):
    cid = conv_id(user["id"], recipient_id)
    doc = {
        "id": str(uuid.uuid4()),
        "conversation_id": cid,
        "sender_id": user["id"],
        "sender_name": user["full_name"],
        "recipient_id": recipient_id,
        "content": content,
        "type": "text",
        "created_at": now_iso(),
    }
    await db.messages.insert_one(doc)
    doc.pop("_id", None)
    # broadcast via ws
    await ws_manager.broadcast(cid, doc)
    return doc

# WebSocket manager
class WSManager:
    def __init__(self):
        self.connections: Dict[str, List[WebSocket]] = {}
    async def connect(self, room: str, ws: WebSocket):
        await ws.accept()
        self.connections.setdefault(room, []).append(ws)
    def disconnect(self, room: str, ws: WebSocket):
        if room in self.connections and ws in self.connections[room]:
            self.connections[room].remove(ws)
    async def broadcast(self, room: str, msg: dict):
        dead = []
        for ws in self.connections.get(room, []):
            try:
                await ws.send_json(msg)
            except Exception:
                dead.append(ws)
        for d in dead:
            self.disconnect(room, d)

ws_manager = WSManager()

@app.websocket("/api/ws/chat")
async def chat_ws(websocket: WebSocket, token: str = Query(...), other: str = Query(...)):
    try:
        payload = decode_token(token)
        user_id = payload["sub"]
    except Exception:
        await websocket.close(code=4401)
        return
    cid = conv_id(user_id, other)
    await ws_manager.connect(cid, websocket)
    try:
        while True:
            data = await websocket.receive_json()
            doc = {
                "id": str(uuid.uuid4()),
                "conversation_id": cid,
                "sender_id": user_id,
                "recipient_id": other,
                "content": data.get("content", ""),
                "type": data.get("type", "text"),
                "created_at": now_iso(),
            }
            await db.messages.insert_one(doc)
            doc.pop("_id", None)
            await ws_manager.broadcast(cid, doc)
    except WebSocketDisconnect:
        ws_manager.disconnect(cid, websocket)

# ---------- AI Recommendations ----------
@api.post("/ai/recommend-workers")
async def recommend_workers(payload: dict, user=Depends(current_user)):
    """Body: { job_description, category, city }"""
    job_desc = payload.get("job_description", "")
    category = payload.get("category")
    city = payload.get("city", "")

    q = {"role": "worker"}
    if category:
        q["worker_profile.category"] = category
    candidates = await db.users.find(q, {"_id": 0, "hashed_password": 0}).limit(20).to_list(20)
    if not candidates:
        return {"recommendations": [], "rationale": "No workers found in this category."}

    # build prompt
    cand_text = "\n".join([
        f"- ID:{c['id']} Name:{c['full_name']} City:{c.get('worker_profile',{}).get('city','')} "
        f"Skills:{','.join(c.get('worker_profile',{}).get('skills',[]))} "
        f"Exp:{c.get('worker_profile',{}).get('experience_years',0)}y "
        f"Rate:{c.get('worker_profile',{}).get('hourly_rate',0)} "
        f"Rating:{c.get('rating_avg',0)}({c.get('rating_count',0)})"
        for c in candidates
    ])
    prompt = f"""Job: {job_desc}
Category: {category}
City: {city}

Available workers:
{cand_text}

Rank the TOP 5 workers best suited for this job. Return ONLY valid JSON in this format:
{{"recommendations": [{{"id": "worker_id", "score": 0-100, "reason": "short reason"}}], "rationale": "1-line overall summary"}}"""

    try:
        chat = LlmChat(api_key=EMERGENT_LLM_KEY, session_id=f"rec-{uuid.uuid4()}",
                       system_message="You are an expert hiring assistant. Return only valid JSON.")
        chat.with_model("anthropic", "claude-sonnet-4-5-20250929")
        response = await chat.send_message(UserMessage(text=prompt))
        # parse JSON from response
        txt = response.strip()
        if txt.startswith("```"):
            txt = txt.split("```")[1]
            if txt.startswith("json"):
                txt = txt[4:]
        start, end = txt.find("{"), txt.rfind("}")
        if start >= 0 and end > start:
            txt = txt[start:end+1]
        parsed = json.loads(txt)
        # enrich with worker data
        cand_map = {c["id"]: c for c in candidates}
        out = []
        for r in parsed.get("recommendations", [])[:5]:
            w = cand_map.get(r.get("id"))
            if w:
                out.append({**w, "ai_score": r.get("score", 0), "ai_reason": r.get("reason", "")})
        return {"recommendations": out, "rationale": parsed.get("rationale", "")}
    except Exception as e:
        log.exception("AI recommend failed")
        # fallback: top by rating
        sorted_c = sorted(candidates, key=lambda x: x.get("rating_avg", 0), reverse=True)[:5]
        return {"recommendations": [{**c, "ai_score": 50, "ai_reason": "Top rated in category"} for c in sorted_c],
                "rationale": "Fallback ranking by rating.", "ai_error": str(e)}

# ---------- Payments (Stripe simulation) ----------
@api.post("/payments")
async def create_payment(payload: PaymentCreate, user=Depends(current_user)):
    booking = await db.bookings.find_one({"id": payload.booking_id})
    if not booking:
        raise HTTPException(404, "Booking not found")
    if user["role"] != "admin" and booking["client_id"] != user["id"]:
        raise HTTPException(403, "You can only pay for your own bookings")
    doc = {
        "id": str(uuid.uuid4()),
        "booking_id": payload.booking_id,
        "client_id": user["id"],
        "amount": payload.amount,
        "method": payload.method,
        "status": "succeeded",  # simulated success for test mode
        "transaction_ref": f"WL-{uuid.uuid4().hex[:12].upper()}",
        "created_at": now_iso(),
    }
    await db.payments.insert_one(doc)
    await db.bookings.update_one({"id": payload.booking_id}, {"$set": {"payment_status": "paid"}})
    doc.pop("_id", None)
    return doc

@api.get("/payments")
async def list_payments(user=Depends(current_user)):
    q = {} if user["role"] == "admin" else {"client_id": user["id"]}
    items = await db.payments.find(q, {"_id": 0}).sort("created_at", -1).to_list(200)
    return items

@api.get("/invoices/{booking_id}")
async def get_invoice(booking_id: str, user=Depends(current_user)):
    b = await db.bookings.find_one({"id": booking_id}, {"_id": 0})
    if not b:
        raise HTTPException(404)
    if user["role"] != "admin" and user["id"] not in (b["client_id"], b["worker_id"]):
        raise HTTPException(403)
    pay = await db.payments.find_one({"booking_id": booking_id}, {"_id": 0}, sort=[("created_at", -1)])
    return {"booking": b, "payment": pay, "invoice_no": f"INV-{booking_id[:8].upper()}",
            "issued_at": now_iso()}

# ---------- Admin ----------
@api.get("/admin/stats")
async def admin_stats(user=Depends(require_role("admin"))):
    users_count = await db.users.count_documents({})
    workers_count = await db.users.count_documents({"role": "worker"})
    clients_count = await db.users.count_documents({"role": "client"})
    jobs_count = await db.jobs.count_documents({})
    bookings_count = await db.bookings.count_documents({})
    revenue_agg = await db.payments.aggregate([
        {"$match": {"status": "succeeded"}},
        {"$group": {"_id": None, "total": {"$sum": "$amount"}}},
    ]).to_list(1)
    revenue = revenue_agg[0]["total"] if revenue_agg else 0
    return {
        "users": users_count, "workers": workers_count, "clients": clients_count,
        "jobs": jobs_count, "bookings": bookings_count, "revenue": revenue
    }

@api.get("/admin/users")
async def admin_users(user=Depends(require_role("admin"))):
    items = await db.users.find({}, {"_id": 0, "hashed_password": 0}).sort("created_at", -1).to_list(500)
    return items

# ---------- Seed ----------
async def seed_data():
    if await db.users.find_one({"email": "admin@worklink.com"}):
        return
    log.info("Seeding initial data...")
    admin = {
        "id": str(uuid.uuid4()), "email": "admin@worklink.com",
        "hashed_password": hash_password("Admin@123"), "full_name": "Admin User",
        "role": "admin", "phone": "+1000", "language": "en", "created_at": now_iso(),
        "avatar": None, "rating_avg": 0, "rating_count": 0, "worker_profile": None,
    }
    await db.users.insert_one(admin)

    # demo client
    client_u = {
        "id": str(uuid.uuid4()), "email": "client@worklink.com",
        "hashed_password": hash_password("Client@123"), "full_name": "Sarah Ahmed",
        "role": "client", "phone": "+966500000001", "language": "en",
        "created_at": now_iso(), "avatar": None, "rating_avg": 0, "rating_count": 0,
        "worker_profile": None,
    }
    await db.users.insert_one(client_u)

    # demo workers
    workers_seed = [
        ("Mohammed Khan", "plumbing", ["pipe-fitting", "leak repair", "water heater"], 8, 35, "Riyadh"),
        ("Ali Rahman", "electrical", ["wiring", "panel installation", "lighting"], 12, 45, "Riyadh"),
        ("Hassan Ibrahim", "carpentry", ["custom furniture", "framing", "doors"], 6, 30, "Jeddah"),
        ("Yusuf Malik", "painting", ["interior", "exterior", "decorative"], 5, 25, "Riyadh"),
        ("Omar Saleh", "construction", ["masonry", "concrete", "renovation"], 15, 50, "Dammam"),
        ("Bilal Hussain", "hvac", ["AC repair", "duct cleaning", "installation"], 10, 40, "Riyadh"),
        ("Faisal Khan", "landscaping", ["garden design", "irrigation", "lawn care"], 7, 28, "Jeddah"),
        ("Ahmed Tariq", "welding", ["mig welding", "metal fabrication", "gates"], 9, 38, "Riyadh"),
    ]
    for name, cat, skills, exp, rate, city in workers_seed:
        await db.users.insert_one({
            "id": str(uuid.uuid4()), "email": f"{name.split()[0].lower()}@worklink.com",
            "hashed_password": hash_password("Worker@123"), "full_name": name,
            "role": "worker", "phone": "+9665000", "language": "en",
            "created_at": now_iso(), "avatar": None,
            "rating_avg": round(4 + (exp % 10) / 10, 1), "rating_count": exp * 2,
            "worker_profile": {
                "category": cat, "skills": skills, "experience_years": exp,
                "bio": f"{exp}+ years of professional {cat} experience. Quality work guaranteed.",
                "hourly_rate": rate, "city": city, "available": True,
                "portfolio": [], "certifications": ["Licensed Professional"],
            }
        })
    log.info("Seed complete.")

@app.on_event("startup")
async def on_startup():
    # Seed must never crash startup (e.g. transient Atlas connectivity);
    # a failed seed should not take the whole service down / cause restart loops.
    try:
        await seed_data()
    except Exception:
        log.exception("Initial seed skipped due to an error (non-fatal)")

# Mount CORS (router is included at the very end, after all routes are defined)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=False,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown():
    client.close()

# ---------- Health checks ----------
# App-level health endpoints (NOT under /api) so the container/Kubernetes
# liveness & readiness probes that hit the backend root return 200.
@app.get("/")
async def health_root():
    return {"status": "ok", "service": "WorkLink API", "version": "1.0"}

@app.get("/health")
async def health_check():
    return {"status": "healthy"}

@api.get("/")
async def root():
    return {"message": "WorkLink API", "version": "1.0"}

@api.get("/health")
async def api_health():
    return {"status": "healthy"}

# Include the API router LAST so every @api route above is registered.
app.include_router(api)
