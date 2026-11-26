"""
Text-to-Speech service for NEC AI Voice Assistant.
Uses Microsoft Edge neural Indian voices (edge-tts) with gTTS fallback so
Telugu, Hindi, and English all speak reliably across any browser/OS.
"""
import io
import re
import logging
import edge_tts
from gtts import gTTS

logger = logging.getLogger(__name__)

VOICE_MAP = {
    "en": "en-IN-NeerjaNeural",
    "te": "te-IN-ShrutiNeural",
    "hi": "hi-IN-SwaraNeural",
    "ja": "ja-JP-NanamiNeural",
}


def clean_text_for_tts(text: str, language: str = "en") -> str:
    """Strip markdown and normalize acronyms/URLs for natural spoken audio."""
    cleaned = re.sub(r"[*_`#]+", "", text).strip()
    if language == "en":
        cleaned = re.sub(r"admissions\.nrtec\.in", "admissions dot n r t e c dot in", cleaned, flags=re.I)
        cleaned = re.sub(r"admissions@nrtec\.in", "admissions at n r t e c dot in", cleaned, flags=re.I)
        cleaned = re.sub(r"nrtec\.in", "n r t e c dot in", cleaned, flags=re.I)
        cleaned = re.sub(r"\bCSE-AI\b", "C S E Artificial Intelligence", cleaned, flags=re.I)
        cleaned = re.sub(r"\bCSE-Cyber\b", "C S E Cyber Security", cleaned, flags=re.I)
        cleaned = re.sub(r"\bCSE-DS\b", "C S E Data Science", cleaned, flags=re.I)
        cleaned = re.sub(r"M\.Tech", "M Tech", cleaned, flags=re.I)
        cleaned = re.sub(r"B\.Tech", "B Tech", cleaned, flags=re.I)
        cleaned = cleaned.replace("10+2", "ten plus two")
        cleaned = re.sub(r"(\d{3})-?(\d{3})-?(\d{4})", r"\1, \2, \3", cleaned)
        for abbr, spoken in [
            ("AICTE", "A I C T E"),
            ("NAAC", "N A A C"),
            ("JNTUK", "J N T U K"),
            ("APSCHE", "A P S C H E"),
            ("EAPCET", "E A P C E T"),
            ("APICET", "A P I C E T"),
            ("PGECET", "P G E C E T"),
        ]:
            cleaned = cleaned.replace(abbr, spoken)
    return cleaned


async def synthesize_speech(text: str, language: str = "en") -> bytes:
    """Generate MP3 audio bytes for the given text and language."""
    lang = language if language in VOICE_MAP else "en"
    spoken_text = clean_text_for_tts(text, lang)
    if not spoken_text:
        return b""

    voice = VOICE_MAP[lang]
    try:
        communicate = edge_tts.Communicate(spoken_text, voice)
        audio_bytes = bytearray()
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio_bytes.extend(chunk["data"])
        if audio_bytes:
            return bytes(audio_bytes)
    except Exception as exc:
        logger.warning("edge-tts failed (%s), falling back to gTTS: %s", voice, exc)

    # Fallback to gTTS
    buf = io.BytesIO()
    tts = gTTS(text=spoken_text, lang=lang)
    tts.write_to_fp(buf)
    return buf.getvalue()

