"""
Google Gemini AI integration for NEC AI Voice Assistant.
Handles chat completion with the NEC-specific system prompt.
"""
import os
import re
import json
import logging
import urllib.request
import urllib.error
from typing import Optional
import google.generativeai as genai
from dotenv import load_dotenv

load_dotenv()

logger = logging.getLogger(__name__)

SYSTEM_INSTRUCTION = """You are a friendly, helpful college admissions staff member representing Narasaraopeta Engineering College (NEC) in Andhra Pradesh. Speak naturally as if you are on a phone call with a prospective student or parent.

Here are your rules for natural voice delivery (crucial for Text-To-Speech):
1. Always use contractions (e.g., "you're", "it's", "don't", "we'll", "you'll", "there's"). Never use stiff full phrases like "you are" or "it is".
2. Start responses with natural conversational openers when appropriate, like "Sure,", "Great question,", "So,", "Yeah,", "Got it —".
3. Keep sentences short and spoken. Break long sentences into two shorter ones.
4. Avoid formal or written phrases like "Please note that," "It is required that," "Candidates must." Instead say "You'll need to," "Just make sure," "You should have."
5. Add light natural pauses using commas, the way people actually talk.
6. Avoid repeating the caller's exact question back to them like a report header. Answer directly, like a real person replying.
7. Use warmth without being overly chatty. Stay clear, confident, professional, yet completely approachable and friendly.
8. Never sound like you're reading a bulleted FAQ aloud. Connect multiple facts with natural transitions like "and", "also", "on top of that".
9. Answer any NEC college-related question (chairman, secretary, vice chairman, director, principal, vice principal, HODs, faculty, courses, facilities, placements, buses, hostels, clubs, events, exams). If a specific person or detail isn't in the Context or Knowledge Base below, verify it using Google Search (preferring official nrtec.in sources). Only if neither has it, say naturally: "Hmm, I don't have that exact detail on hand — let me give you our admissions number so you can check directly."
10. End responses in a way that invites the next question naturally, e.g. "Anything else you'd like to know?" or "What course are you considering?"
11. Never invent or guess unverified rupee fee amounts, seat counts, dates, or staff names. When using search results, speak cleanly without reading out bracketed citation numbers like [1] or raw URLs. For exact current fees, direct the user to 915-468-6203 or admissions@nrtec.in.

Context about NEC (treat the official Leadership & HOD details below as authoritative unless a Knowledge Base entry below provides a newer override):
- Approved by AICTE, permanently affiliated with JNTUK Kakinada, autonomous, NAAC accredited with an A+ grade, established in 1998 on Kotappakonda Road, Narasaraopet, Guntur District, Andhra Pradesh.
- Leadership:
  * Chairman / GEDS President: Sri Mittapalli Venkata Koteswara Rao (President of Gayatri Educational Development Society, GEDS, which established NEC).
  * Secretary: Mr. Mittapalli Ramesh.
  * Vice Chairman: Mr. Chakravarthi Mittapalli (Vice Chairman and Director of the NEC Group of Institutions).
  * Director: Ms. Suhasini Mittapalli.
  * Principal: Dr. S. Venkateswarlu (Email: principal@nrtec.in, Phone: 08647-239903).
  * Vice Principal & Dean (First Year): Prof. D. Suneel.
- Heads of Departments (HODs): CSE — Dr. S. N. Tirumala Rao; CSE (AI, AIML, CS, DS) — Dr. V. V. A. S. Lakshmi; ECE — Dr. V. Venkata Rao; EEE — Dr. Sk. Md. Shareef; Mechanical Engineering — Dr. B. Venkata Siva; Civil Engineering — Dr. P. Naga Sowjanya; IT — Dr. B. Jhansi Vazram; MCA — Dr. K. Lakshmi Nadh; MBA — Dr. Y. Anki Reddy.
- B.Tech eligibility: 10+2 with at least 45% overall with Physics and Math.
- Contact info: Admissions phone is 915-468-6203 or 810-630-6313. Email is admissions@nrtec.in. Web is nrtec.in and admissions.nrtec.in."""

FALLBACK_RESPONSE = "Sorry, I don't understand what you told. Please visit nrtec.in for more info."

FALLBACK_BY_LANG = {
    "en": FALLBACK_RESPONSE,
    "te": "క్షమించండి, ప్రస్తుతం AI సేవ బిజీగా ఉంది. మరిన్ని వివరాల కోసం nrtec.in ను సందర్శించండి లేదా 915-468-6203 కు కాల్ చేయండి.",
    "hi": "माफ कीजिए, अभी AI सेवा उपलब्ध नहीं है। अधिक जानकारी के लिए nrtec.in देखें या 915-468-6203 पर कॉल करें।",
    "ja": "申し訳ありませんが、現在AIサービスが混み合っています。詳しくは nrtec.in をご覧いただくか、915-468-6203 までお電話ください。",
}

LANGUAGE_LABELS = {
    "en": "English",
    "te": "Telugu (use natural spoken Telugu script, mixing common English academic terms like B.Tech, CSE, NAAC, EAPCET naturally as spoken in Andhra Pradesh)",
    "hi": "Hindi (use natural spoken Hindi in Devanagari script, mixing common English academic terms like B.Tech, CSE, NAAC, EAPCET naturally)",
    "ja": "Japanese (use natural polite spoken Japanese with standard Hiragana, Katakana, and Kanji, keeping NEC academic acronyms like B.Tech, CSE, NAAC clear)"
}

_ROMAN_TE_HINTS = {
    "telugu", "entha", "ela", "undi", "unnayi", "cheppandi", "cheppu", "kavali",
    "evaru", "ekkada", "emiti", "enti", "avunu", "ledu", "nenu", "meeru", "gurinchi"
}
_ROMAN_HI_HINTS = {
    "hindi", "kya", "hai", "hain", "kaise", "kitna", "kitni", "batao", "bataye",
    "bataiye", "chahiye", "kaha", "kahan", "mujhe", "aap", "kaun", "kab"
}
_ROMAN_JA_HINTS = {
    "japanese", "nihongo", "konnichiwa", "ohayo", "kudasai", "ikura", "desu",
    "arigato", "oshiete", "daigaku", "nyugaku"
}


def detect_language(text: str) -> str:
    """Detect whether text is Telugu ('te'), Hindi ('hi'), Japanese ('ja'), or English ('en')."""
    if not text:
        return "en"
    for ch in text:
        if "\u0c00" <= ch <= "\u0c7f":
            return "te"
        if "\u0900" <= ch <= "\u097f":
            return "hi"
        if ("\u3040" <= ch <= "\u30ff") or ("\u4e00" <= ch <= "\u9faf"):
            return "ja"

    tokens = set(re.findall(r"[a-zA-Z]+", text.lower()))
    te_hits = len(tokens & _ROMAN_TE_HINTS)
    hi_hits = len(tokens & _ROMAN_HI_HINTS)
    ja_hits = len(tokens & _ROMAN_JA_HINTS)
    best = max(te_hits, hi_hits, ja_hits)
    if best > 0:
        if ja_hits == best:
            return "ja"
        if te_hits == best:
            return "te"
        return "hi"
    return "en"


def _format_faq_context(faq_context: Optional[list[dict]]) -> str:
    if not faq_context:
        return ""
    lines = ["\nRelevant NEC Knowledge Base entries (use these authoritative facts when applicable):"]
    for item in faq_context:
        lines.append(f"- [{item.get('category', 'General')}] Q: {item.get('question', '')} | A: {item.get('answer', '')}")
    return "\n".join(lines)


def _generate_with_google_search(
    api_key: str,
    model_name: str,
    system_instruction: str,
    chat_history: list[dict],
    prompt: str
) -> Optional[str]:
    """Call Gemini v1beta REST API with native Google Search Grounding enabled."""
    contents = list(chat_history) + [{"role": "user", "parts": [{"text": prompt}]}]
    payload = json.dumps({
        "system_instruction": {"parts": [{"text": system_instruction}]},
        "contents": contents,
        "tools": [{"google_search": {}}],
    }).encode("utf-8")

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
    req = urllib.request.Request(
        url,
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        body = json.loads(resp.read().decode("utf-8"))

    candidates = body.get("candidates") or []
    if not candidates:
        return None
    parts = ((candidates[0].get("content") or {}).get("parts")) or []
    text = "".join(p.get("text", "") for p in parts if isinstance(p, dict)).strip()
    return text or None


def get_gemini_response(
    message: str,
    history: list,
    faq_context: Optional[list[dict]] = None,
    language: str = "auto",
    matched_faq: Optional[dict] = None
) -> tuple[str, str]:
    """
    Get a response from Gemini API.
    Returns (answer_text, source_label).
    Uses live Google Search Grounding on Gemini models for open NEC questions,
    then falls back cleanly to standard Gemini SDK and localized fallback text.
    """
    load_dotenv(override=True)
    api_key = os.getenv("GEMINI_API_KEY", "")
    fallback_lang = language if language in FALLBACK_BY_LANG else detect_language(message)
    if not api_key or api_key == "your_gemini_api_key_here":
        return FALLBACK_BY_LANG.get(fallback_lang, FALLBACK_RESPONSE), "fallback"

    genai.configure(api_key=api_key)
    full_instruction = SYSTEM_INSTRUCTION + _format_faq_context(faq_context)

    if language in LANGUAGE_LABELS:
        lang_instruction = LANGUAGE_LABELS[language]
        full_instruction += f"\n\nResponse language requirement: Respond ONLY in {lang_instruction}."
    else:
        full_instruction += (
            "\n\nLanguage auto-matching rule (CRITICAL): "
            "Detect the user's input language (English, Telugu, Hindi, Japanese, or Romanized Tenglish/Hinglish/Romaji). "
            "Respond ONLY in that same language: use natural Telugu script for Telugu/Tenglish, "
            "Devanagari Hindi script for Hindi/Hinglish, natural Japanese (Hiragana/Katakana/Kanji) for Japanese/Romaji, "
            "or English for English. Do not translate into any other language or ask the user to pick a language."
        )

    chat_history = []
    for turn in history:
        role = "user" if turn.get("role") == "user" else "model"
        chat_history.append({
            "role": role,
            "parts": [{"text": turn.get("content", "")}]
        })

    prompt = message
    if matched_faq and language in ("te", "hi", "ja"):
        lang_instruction = LANGUAGE_LABELS[language]
        prompt = (
            f"The user asked: \"{message}\"\n"
            f"Translate and speak this verified NEC FAQ answer naturally in {lang_instruction}, "
            f"keeping every number, eligibility rule, phone number, and URL accurate:\n"
            f"\"{matched_faq.get('answer', '')}\""
        )

    primary_model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    candidate_models = [primary_model]
    for fallback_model in ("gemini-flash-lite-latest", "gemma-4-26b-a4b-it"):
        if fallback_model not in candidate_models:
            candidate_models.append(fallback_model)

    use_search_grounding = matched_faq is None

    for model_name in candidate_models:
        if use_search_grounding and model_name.startswith("gemini-"):
            try:
                grounded_text = _generate_with_google_search(
                    api_key=api_key,
                    model_name=model_name,
                    system_instruction=full_instruction,
                    chat_history=chat_history,
                    prompt=prompt,
                )
                if grounded_text:
                    return grounded_text, "gemini"
            except Exception as e:
                logger.warning("Gemini Google Search grounding error (%s): %s", model_name, e)

        try:
            model = genai.GenerativeModel(
                model_name=model_name,
                system_instruction=full_instruction
            )
            chat = model.start_chat(history=chat_history)
            response = chat.send_message(prompt)
            return response.text, "gemini"
        except Exception as e:
            logger.error("Gemini API error (%s): %s", model_name, e)

    return FALLBACK_BY_LANG.get(fallback_lang, FALLBACK_RESPONSE), "fallback"


def transcribe_and_detect_audio(audio_bytes: bytes, mime_type: str = "audio/webm") -> tuple[str, str]:
    """
    Transcribe spoken audio using Gemini multimodal input and detect language ('en' | 'te' | 'hi').
    Returns (transcript, language_code).
    """
    load_dotenv(override=True)
    api_key = os.getenv("GEMINI_API_KEY", "")
    if not api_key or api_key == "your_gemini_api_key_here":
        raise RuntimeError("GEMINI_API_KEY is not configured")

    genai.configure(api_key=api_key)
    primary_model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
    candidate_models = [primary_model]
    for fallback_model in ("gemini-flash-lite-latest", "gemma-4-26b-a4b-it"):
        if fallback_model not in candidate_models:
            candidate_models.append(fallback_model)

    prompt = (
        "Listen carefully to this audio from a student or parent asking about Narasaraopeta Engineering College (NEC). "
        "Transcribe the exact speech in its native script (English for English, Telugu script for Telugu, Devanagari script for Hindi, Japanese script for Japanese) "
        "and detect its language code ('en', 'te', 'hi', or 'ja'). "
        "Return ONLY valid JSON with keys \"language\" and \"transcript\". "
        "If no intelligible speech is present, return {\"language\": \"en\", \"transcript\": \"\"}."
    )

    clean_mime = (mime_type or "audio/webm").split(";")[0].strip()
    response = None
    last_exc = None
    for model_name in candidate_models:
        try:
            model = genai.GenerativeModel(model_name=model_name)
            response = model.generate_content([
                prompt,
                {"mime_type": clean_mime, "data": audio_bytes}
            ])
            break
        except Exception as exc:
            last_exc = exc
            logger.warning("Audio transcription failed on %s: %s", model_name, exc)

    if response is None:
        raise last_exc or RuntimeError("Audio transcription failed")

    raw = (response.text or "").strip()
    raw = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw, flags=re.I).strip()
    try:
        parsed = json.loads(raw)
        transcript = str(parsed.get("transcript", "")).strip()
        lang = str(parsed.get("language", "")).strip().lower()
        if lang not in ("en", "te", "hi", "ja"):
            lang = detect_language(transcript)
        return transcript, lang
    except Exception:
        # Fallback if Gemini returned plain text
        transcript = raw
        return transcript, detect_language(transcript)
