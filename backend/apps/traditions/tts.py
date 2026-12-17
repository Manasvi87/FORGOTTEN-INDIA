"""On-demand audio resolution and disk cache for Ancient Texts shlokas, words, and meanings."""

from __future__ import annotations

import asyncio
from concurrent.futures import ThreadPoolExecutor
import hashlib
import http.client
import json
import logging
import os
from pathlib import Path
import re
import socket
import ssl
import tempfile
from typing import Literal
from urllib.parse import urlparse

logger = logging.getLogger(__name__)

TtsKind = Literal["word", "meaning", "line", "shloka"]

CACHE_VERSION = "v1"
MAX_TEXT_LENGTH = 450
MAX_SHLOKA_LENGTH = 1500
DEFAULT_AUDIO_BUCKET_URL = (
    "https://br-divine-lab-bio28xlg.storage.c-5.ap-southeast-1.aws.neon.tech/audio"
)
DEFAULT_SHLOKA_AUDIO_BASE_URL = f"{DEFAULT_AUDIO_BUCKET_URL}/shlokas"

VOICE_SPECS: dict[tuple[str, str], tuple[str, str]] = {
    ("word", "en"): ("hi-IN-MadhurNeural", "-6%"),
    ("word", "hi"): ("hi-IN-MadhurNeural", "-6%"),
    ("meaning", "en"): ("en-IN-NeerjaNeural", "-3%"),
    ("meaning", "hi"): ("hi-IN-SwaraNeural", "-4%"),
    ("line", "en"): ("en-IN-NeerjaNeural", "-3%"),
    ("line", "hi"): ("hi-IN-SwaraNeural", "-4%"),
}


class TtsInputError(ValueError):
    """Raised when the requested audio payload is empty or exceeds limits."""


class TtsSynthesisError(RuntimeError):
    """Raised when edge-tts synthesis fails upstream."""


class ShlokaAudioNotFoundError(FileNotFoundError):
    """Raised when no pre-generated shloka clip exists in object storage yet."""


def get_tts_cache_dir() -> Path:
    """Return the writable temporary directory used for cached audio clips."""
    cache_dir = Path(tempfile.gettempdir()) / "forgotten_india_tts"
    cache_dir.mkdir(parents=True, exist_ok=True)
    return cache_dir


def get_shloka_audio_base_url() -> str:
    """Return the public object-storage base URL for pre-generated Sanskrit shlokas."""
    configured = (os.environ.get("SHLOKA_AUDIO_BASE_URL") or "").strip().rstrip("/")
    return configured or DEFAULT_SHLOKA_AUDIO_BASE_URL


def get_word_audio_base_url() -> str:
    """Return the public object-storage base URL for pre-generated Vagdhenu word clips."""
    configured = (os.environ.get("WORD_AUDIO_BASE_URL") or "").strip().rstrip("/")
    if configured:
        return configured
    shloka_base = get_shloka_audio_base_url()
    if shloka_base.endswith("/shlokas"):
        return f"{shloka_base[:-len('/shlokas')]}/words"
    return f"{DEFAULT_AUDIO_BUCKET_URL}/words"


def normalize_shloka_key(text: str) -> str:
    """Canonicalize Devanagari shloka text cleanly matching scripts/generate_sanskrit_audio.py."""
    cleaned = re.sub(r"[।॥|]+", " ", (text or "").strip())
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned.strip().lower()


def shloka_hash(text: str) -> str:
    """Return the 12-character SHA-1 clip key for a Devanagari shloka."""
    normalized = normalize_shloka_key(text)
    if not normalized:
        raise TtsInputError("Shloka text parameter is required.")
    if len(normalized) > MAX_SHLOKA_LENGTH:
        raise TtsInputError(f"Shloka exceeds {MAX_SHLOKA_LENGTH} character limit.")
    return hashlib.sha1(normalized.encode("utf-8")).hexdigest()[:12]


def sanitize_tts_text(text: str, kind: str) -> str:
    """Normalize punctuation and enforce length bounds for spoken text."""
    cleaned = re.sub(r"[—–]+", ", ", (text or ""))
    cleaned = re.sub(r"\s*,\s*", ", ", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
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


def _resolve_doh_ipv4(hostname: str) -> str | None:
    """Resolve an A record via Cloudflare DNS-over-HTTPS when local OS DNS fails."""
    conn: http.client.HTTPSConnection | None = None
    try:
        conn = http.client.HTTPSConnection("1.1.1.1", 443, timeout=5)
        conn.request(
            "GET",
            f"/dns-query?name={hostname}&type=A",
            headers={"Accept": "application/dns-json"},
        )
        resp = conn.getresponse()
        if resp.status != 200:
            return None
        payload = json.loads(resp.read().decode("utf-8"))
        for ans in payload.get("Answer") or []:
            if ans.get("type") == 1 and ans.get("data"):
                return str(ans["data"])
    except Exception:
        return None
    finally:
        if conn is not None:
            conn.close()
    return None


def _https_get_with_sni(url: str, *, connect_host: str | None = None, sni_host: str | None = None) -> tuple[int, bytes]:
    parsed = urlparse(url)
    hostname = parsed.hostname or ""
    path = parsed.path + (f"?{parsed.query}" if parsed.query else "")
    port = parsed.port or (443 if parsed.scheme == "https" else 80)

    if parsed.scheme == "http":
        conn = http.client.HTTPConnection(connect_host or hostname, port, timeout=12)
    else:
        context = ssl.create_default_context()
        if connect_host and sni_host and connect_host != sni_host:
            sock = socket.create_connection((connect_host, port), timeout=12)
            ssock = context.wrap_socket(sock, server_hostname=sni_host)
            conn = http.client.HTTPSConnection(hostname, port, timeout=12)
            conn.sock = ssock
        else:
            conn = http.client.HTTPSConnection(hostname, port, timeout=12, context=context)

    try:
        conn.request("GET", path, headers={"Host": sni_host or hostname})
        resp = conn.getresponse()
        return resp.status, resp.read()
    finally:
        conn.close()


def fetch_public_storage_object(url: str) -> bytes | None:
    """Fetch an object from public storage with Cloudflare DoH fallback on local DNS errors."""
    parsed = urlparse(url)
    hostname = parsed.hostname or ""
    if not hostname:
        return None

    try:
        status_code, body = _https_get_with_sni(url)
    except OSError as exc:
        ip = _resolve_doh_ipv4(hostname)
        if not ip:
            logger.warning("Storage fetch failed for %s: %s", url, exc)
            return None
        status_code, body = _https_get_with_sni(url, connect_host=ip, sni_host=hostname)

    if status_code == 200 and body:
        return body
    return None


def _get_pregenerated_clip_from_storage(
    text: str, *, subfolder: str, base_url: str
) -> tuple[bytes, str] | None:
    """Fetch and cache a pre-generated `.mp3` or `.wav` clip by canonical hash."""
    digest = shloka_hash(text)
    cache_dir = get_tts_cache_dir() / subfolder
    cache_dir.mkdir(parents=True, exist_ok=True)

    candidates = (
        ("mp3", "audio/mpeg"),
        ("wav", "audio/wav"),
    )
    for ext, content_type in candidates:
        cached = cache_dir / f"{digest}.{ext}"
        if cached.is_file() and cached.stat().st_size > 0:
            return cached.read_bytes(), content_type

    root_url = base_url.rstrip("/")
    for ext, content_type in candidates:
        remote_url = f"{root_url}/{digest}.{ext}"
        data = fetch_public_storage_object(remote_url)
        if data:
            cached = cache_dir / f"{digest}.{ext}"
            tmp_path = cached.with_suffix(".tmp")
            tmp_path.write_bytes(data)
            tmp_path.replace(cached)
            return data, content_type
    return None


def get_word_audio_from_storage(word_text: str) -> tuple[bytes, str] | None:
    """Return `(audio_bytes, content_type)` for a pre-generated Vagdhenu Sanskrit word if uploaded."""
    cleaned = sanitize_tts_text(word_text, "word")
    return _get_pregenerated_clip_from_storage(
        cleaned, subfolder="words", base_url=get_word_audio_base_url()
    )


def get_shloka_audio_from_storage(devanagari: str) -> tuple[bytes, str]:
    """Return `(audio_bytes, content_type)` for a pre-generated Vagdhenu shloka clip."""
    hit = _get_pregenerated_clip_from_storage(
        devanagari, subfolder="shlokas", base_url=get_shloka_audio_base_url()
    )
    if hit is not None:
        return hit

    raise ShlokaAudioNotFoundError(
        f"Shloka clip not yet uploaded for key {shloka_hash(devanagari)}."
    )
