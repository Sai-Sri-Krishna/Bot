"""
Chat router for NEC AI FastAPI backend.

Endpoints:
  GET  /api/predefined  — returns all FAQ entries (for Angular FAQ tab)
  POST /api/chat        — runs FAQ matching + optional Gemini fallback
  POST /api/chat/history — persists session messages to DB
"""
import json
import logging
from typing import Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from models import FaqEntry, ChatSession, ChatMessage
from services.faq_matcher import find_local_answer, retrieve_relevant_faqs
from services.gemini_service import (
    detect_language,
    get_gemini_response,
    transcribe_and_detect_audio,
    FALLBACK_RESPONSE,
)
from services.tts_service import synthesize_speech
from services.rate_limiter import chat_limiter, voice_limiter, tts_limiter, client_ip

logger = logging.getLogger(__name__)
router = APIRouter()


# ─── Pydantic Schemas ────────────────────────────────────────────────────────

class HistoryItem(BaseModel):
    role: str  # "user" | "model"
    content: str


class ChatRequest(BaseModel):
    message: str
    history: Optional[list[HistoryItem]] = []
    language: str = "auto"  # "auto" | "en" | "te" | "hi" | "ja"


class ChatResponse(BaseModel):
    answer: str
    source: str
    matched_question: Optional[str] = None
    matched_faq_id: Optional[int] = None
    language: str = "en"


class VoiceChatResponse(ChatResponse):
    transcript: str


class TtsRequest(BaseModel):
    text: str
    language: str = "auto"


class MessageItem(BaseModel):
    sender: str   # "USER" | "ASSISTANT"
    text: str
    source: Optional[str] = None
    matched_faq_id: Optional[int] = None


class SaveHistoryRequest(BaseModel):
    session_id: Optional[int] = None
    is_guest: bool = True
    user_id: Optional[int] = None
    messages: list[MessageItem]


# ─── Helpers ─────────────────────────────────────────────────────────────────

def _faq_to_dict(faq: FaqEntry) -> dict:
    return {
        "id": faq.id,
        "question": faq.question,
        "answer": faq.answer,
        "category": faq.category,
        "aliases": [a.alias_text for a in (faq.aliases or [])]
    }


# ─── Routes ──────────────────────────────────────────────────────────────────

@router.get("/predefined")
def get_predefined(db: Session = Depends(get_db)):
    """Return all FAQ entries — consumed by Angular FAQs tab."""
    faqs = db.query(FaqEntry).order_by(FaqEntry.category, FaqEntry.id).all()
    return [_faq_to_dict(f) for f in faqs]


def _process_chat(
    message: str,
    history_payload: list[dict],
    requested_lang: str,
    db: Session
) -> ChatResponse:
    """Shared FAQ + RAG + Gemini pipeline with automatic language detection."""
    detected_lang = detect_language(message)
    lang = requested_lang if requested_lang in ("en", "te", "hi", "ja") else detected_lang

    faqs = db.query(FaqEntry).all()
    faq_dicts = [_faq_to_dict(f) for f in faqs]

    # Try local match
    match = find_local_answer(message, faq_dicts)
    if match:
        if lang != "en":
            translated, source = get_gemini_response(
                message,
                [],
                faq_context=[match],
                language=lang,
                matched_faq=match
            )
            if source == "gemini":
                return ChatResponse(
                    answer=translated,
                    source="local",
                    matched_question=match["question"],
                    matched_faq_id=match["id"],
                    language=detect_language(translated) if lang == "auto" else lang
                )
        return ChatResponse(
            answer=match["answer"],
            source="local",
            matched_question=match["question"],
            matched_faq_id=match["id"],
            language="en"
        )

    # No local match — ground Gemini in full DB FAQs for non-English queries (or small DBs)
    gemini_lang_arg = requested_lang if requested_lang in ("en", "te", "hi", "ja") else (
        detected_lang if detected_lang in ("te", "hi", "ja") else "auto"
    )
    if gemini_lang_arg != "en" or len(faq_dicts) <= 45:
        relevant_faqs = faq_dicts
    else:
        relevant_faqs = retrieve_relevant_faqs(message, faq_dicts, top_k=10)
    answer, source = get_gemini_response(
        message,
        history_payload,
        faq_context=relevant_faqs,
        language=gemini_lang_arg
    )
    resp_lang = detect_language(answer)
    if resp_lang == "en" and lang in ("te", "hi", "ja") and source == "gemini":
        resp_lang = lang
    return ChatResponse(answer=answer, source=source, language=resp_lang)


@router.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest, http_request: Request, db: Session = Depends(get_db)):
    """
    Main chat endpoint.
    1. Auto-detects user language.
    2. Tries local FAQ fuzzy match first.
    3. Falls back to DB-grounded Gemini AI if no match.
    """
    chat_limiter.check(client_ip(http_request))
    message = request.message.strip()
    if not message:
        raise HTTPException(status_code=400, detail="Message is required")

    requested_lang = (request.language or "auto").lower()
    history_payload = [{"role": h.role, "content": h.content} for h in (request.history or [])]
    return _process_chat(message, history_payload, requested_lang, db)


@router.post("/voice-chat", response_model=VoiceChatResponse)
async def voice_chat(
    http_request: Request,
    audio: UploadFile = File(...),
    history: str = Form("[]"),
    db: Session = Depends(get_db)
):
    """
    Accepts spoken audio (WebM/Ogg/Wav), auto-transcribes & detects language
    (English/Telugu/Hindi) via Gemini, then runs FAQ + RAG + Gemini chat.
    """
    voice_limiter.check(client_ip(http_request))
    audio_bytes = await audio.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Empty audio recording")

    try:
        parsed_history = json.loads(history) if history else []
        if not isinstance(parsed_history, list):
            parsed_history = []
    except Exception:
        parsed_history = []

    try:
        transcript, detected_lang = transcribe_and_detect_audio(
            audio_bytes,
            audio.content_type or "audio/webm"
        )
    except Exception as exc:
        logger.error("Audio transcription failed: %s", exc)
        raise HTTPException(status_code=500, detail="Could not process audio input")

    if not transcript:
        raise HTTPException(status_code=400, detail="No speech detected in recording")

    chat_res = _process_chat(transcript, parsed_history, detected_lang, db)
    return VoiceChatResponse(
        transcript=transcript,
        answer=chat_res.answer,
        source=chat_res.source,
        matched_question=chat_res.matched_question,
        matched_faq_id=chat_res.matched_faq_id,
        language=chat_res.language
    )


@router.post("/tts")
async def text_to_speech(request: TtsRequest, http_request: Request):
    """Synthesize spoken MP3 audio for English, Telugu, or Hindi."""
    tts_limiter.check(client_ip(http_request))
    text = (request.text or "").strip()
    if not text:
        raise HTTPException(status_code=400, detail="Text is required")

    lang = (request.language or "auto").lower()
    if lang not in ("en", "te", "hi", "ja"):
        lang = detect_language(text)

    try:
        mp3_bytes = await synthesize_speech(text, lang)
    except Exception as exc:
        logger.error("TTS synthesis failed: %s", exc)
        raise HTTPException(status_code=500, detail="TTS synthesis failed")

    return Response(content=mp3_bytes, media_type="audio/mpeg")


@router.post("/chat/history", status_code=201)
def save_history(request: SaveHistoryRequest, db: Session = Depends(get_db)):
    """Persist or append conversation messages to a chat session in the database."""
    session = None
    if request.session_id is not None:
        session = db.query(ChatSession).filter(ChatSession.id == request.session_id).first()

    if session is None:
        session = ChatSession(
            user_id=request.user_id,
            is_guest=request.is_guest
        )
        db.add(session)
        db.flush()

    for msg in request.messages:
        db_msg = ChatMessage(
            session_id=session.id,
            sender=msg.sender,
            text=msg.text,
            source=msg.source,
            matched_faq_id=msg.matched_faq_id
        )
        db.add(db_msg)

    db.commit()
    return {"session_id": session.id, "messages_saved": len(request.messages)}
