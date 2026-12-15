"""On-demand neural TTS synthesis and disk cache for Ancient Texts word/meaning audio."""

from __future__ import annotations

import asyncio
from concurrent.futures import ThreadPoolExecutor
import hashlib
import logging
from pathlib import Path
import re
import tempfile
from typing import Literal

logger = logging.getLogger(__name__)

TtsKind = Literal["word", "meaning", "line"]

CACHE_VERSION = "v1"
MAX_TEXT_LENGTH = 450

VOICE_SPECS: dict[tuple[str, str], tuple[str, str]] = {
    ("word", "en"): ("hi-IN-MadhurNeural", "-6%"),
    ("word", "hi"): ("hi-IN-MadhurNeural", "-6%"),
    ("meaning", "en"): ("en-IN-NeerjaNeural", "-3%"),
    ("meaning", "hi"): ("hi-IN-SwaraNeural", "-4%"),
    ("line", "en"): ("en-IN-NeerjaNeural", "-3%"),
    ("line", "hi"): ("hi-IN-SwaraNeural", "-4%"),
}


class TtsInputError(ValueError):
    """Raised when the requested TTS payload is empty or exceeds limits."""


class TtsSynthesisError(RuntimeError):
    """Raised when edge-tts synthesis fails upstream."""


def get_tts_cache_dir() -> Path:
    """Return the writable temporary directory used for cached MP3 clips."""
    cache_dir = Path(tempfile.gettempdir()) / "forgotten_india_tts"
    cache_dir.mkdir(parents=True, exist_ok=True)
    return cache_dir


def sanitize_tts_text(text: str, kind: str) -> str:
    """Normalize punctuation and enforce length bounds for spoken text."""
    cleaned = re.sub(r"\s+", " ", (text or "")).strip()
    cleaned = re.sub(r"\s*/\s*", ", ", cleaned)
    if kind == "word":
        cleaned = cleaned.replace("॥", "").replace("।", "").strip()
    if not cleaned:
        raise TtsInputError("Text parameter is required.")
    if len(cleaned) > MAX_TEXT_LENGTH:
        raise TtsInputError(f"Text exceeds {MAX_TEXT_LENGTH} character limit.")
    return cleaned


def resolve_voice_and_rate(kind: str, lang: str) -> tuple[str, str]:
    """Return `(voice_name, rate_adjustment)` for a given kind and language."""
    normalized_lang = "hi" if lang == "hi" else "en"
    normalized_kind = kind if kind in ("word", "meaning", "line") else "line"
    return VOICE_SPECS[(normalized_kind, normalized_lang)]


async def _stream_edge_tts(text: str, voice: str, rate: str) -> bytes:
    """Synthesize MP3 bytes asynchronously via edge-tts."""
    import edge_tts

    communicator = edge_tts.Communicate(text, voice=voice, rate=rate)
    chunks: list[bytes] = []
    async for chunk in communicator.stream():
        if chunk.get("type") == "audio":
            data = chunk.get("data")
            if isinstance(data, (bytes, bytearray)):
                chunks.append(bytes(data))
    audio = b"".join(chunks)
    if not audio:
        raise TtsSynthesisError("Empty audio stream returned by TTS engine.")
    return audio


def _run_coroutine_sync(coro) -> bytes:
    """Execute an async coroutine safely whether or not a loop is active."""
    try:
        asyncio.get_running_loop()
    except RuntimeError:
        return asyncio.run(coro)
    with ThreadPoolExecutor(max_workers=1) as pool:
        return pool.submit(asyncio.run, coro).result()


def synthesize_tts_mp3(text: str, voice: str, rate: str) -> bytes:
    """Synthesize MP3 bytes synchronously via edge-tts."""
    try:
        return _run_coroutine_sync(_stream_edge_tts(text, voice, rate))
    except TtsSynthesisError:
        raise
    except Exception as exc:  # pragma: no cover - upstream network/runtime failure
        logger.warning("edge-tts synthesis failed for voice=%s: %s", voice, exc)
        raise TtsSynthesisError("Audio synthesis failed.") from exc


def get_or_create_tts_mp3(*, kind: str, lang: str, text: str) -> tuple[bytes, str]:
    """Return `(mp3_bytes, voice_name)` from disk cache or live synthesis."""
    if kind not in ("word", "meaning", "line"):
        raise TtsInputError("Invalid kind. Expected one of: word, meaning, line.")

    cleaned = sanitize_tts_text(text, kind)
    voice, rate = resolve_voice_and_rate(kind, lang)
    digest = hashlib.sha256(
        f"{CACHE_VERSION}|{kind}|{voice}|{rate}|{cleaned}".encode("utf-8")
    ).hexdigest()[:24]

    cache_path = get_tts_cache_dir() / f"{digest}.mp3"
    if cache_path.is_file() and cache_path.stat().st_size > 0:
        return cache_path.read_bytes(), voice

    audio_bytes = synthesize_tts_mp3(cleaned, voice, rate)
    tmp_path = cache_path.with_suffix(".tmp")
    tmp_path.write_bytes(audio_bytes)
    tmp_path.replace(cache_path)
    return audio_bytes, voice
