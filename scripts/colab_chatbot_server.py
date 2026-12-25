"""
Colab FastAPI + Cloudflare Tunnel server cell for Forgotten India's Ask the Guide chatbot.

Run this AFTER your setup, Ollama pull, and Cell 7 (DistilBERT classifier + `answer`) cells in ChatBot.ipynb.
It fixes history/Hindi edge cases, starts FastAPI on port 8000, opens a public *.trycloudflare.com URL,
and can optionally auto-register the live URL with your Forgotten India Django backend.
"""

import json
import re
import subprocess
import threading
import time
import urllib.request

# 1. Install FastAPI + uvicorn cleanly if missing
subprocess.run(["pip", "-q", "install", "fastapi", "uvicorn"], check=True)


def _safe_clean(text: str) -> str:
    text = re.sub(r"(according to|based on|as per|per)\s+\[?passages?\s*\d+\]?\s*,?\s*", "", text or "", flags=re.I)
    text = re.sub(r"\[?passages?\s*\d+\]?[,:]?\s*", "", text, flags=re.I).strip()
    if not text:
        return "I could not generate a response right now. Please try rephrasing your question."
    return text[:1].upper() + text[1:]


def _to_english_retrieval_query(q: str) -> str:
    """If the user wrote in Devanagari/Hindi, translate concisely to English for BGE + DistilBERT."""
    if not re.search(r"[\u0900-\u097F]", q):
        return q
    try:
        tr = ollama.chat(  # noqa: F821 (defined in Colab notebook)
            model="llama3.1:8b",
            messages=[
                {
                    "role": "system",
                    "content": "Translate the user's question to concise natural English for search. Output ONLY the English translation.",
                },
                {"role": "user", "content": q},
            ],
            options={"temperature": 0.0},
        )
        en_q = (tr["message"]["content"] or "").strip()
        return en_q or q
    except Exception:
        return q


def _normalize_history(raw_history):
    """Accept either [{'role': 'user'|'assistant', 'content': '...'}] or [(user, assistant)]."""
    pairs = []
    pending_user = None
    for item in raw_history or []:
        if isinstance(item, (list, tuple)) and len(item) >= 2:
            pairs.append((str(item[0]), str(item[1])))
        elif isinstance(item, dict):
            role = str(item.get("role") or "").lower()
            content = str(item.get("content") or "").strip()
            if not content:
                continue
            if role == "user":
                pending_user = content
            elif role == "assistant" and pending_user is not None:
                pairs.append((pending_user, content))
                pending_user = None
    return pairs


def answer_api(question: str, history=None, lang: str = "en", visitor_language: str = "English"):
    pairs = _normalize_history(history)
    cls_query = _to_english_retrieval_query(question)
    label, p = classify(cls_query)  # noqa: F821
    eff_q = cls_query

    if pairs and len(cls_query.split()) <= 6 and (label == "unclear" or p < 0.85):
        merged = _to_english_retrieval_query(pairs[-1][0]) + " " + cls_query
        m_label, m_p = classify(merged)  # noqa: F821
        if m_label in ("website_help", "tradition_question") and m_p >= 0.85:
            eff_q, label, p = merged, m_label, m_p

    idx = []
    if label in ("website_help", "tradition_question"):
        scope = {"website_help": "website", "tradition_question": "traditions"}[label] if p >= 0.85 else None
        idx = retrieve(eff_q, scope=scope, show=False)  # noqa: F821

    lang_instruction = ""
    if lang == "hi" or re.search(r"[\u0900-\u097F]", question):
        lang_instruction = "\nReply in clear, natural Hindi (Devanagari script)."
    elif visitor_language and visitor_language != "English":
        lang_instruction = f"\nIf helpful, keep your reply accessible in {visitor_language}."

    if idx:
        ctx = "\n\n---\n\n".join(chunks[i]["text"] for i in idx)  # noqa: F821
        user_prompt = (
            f"Reference notes (for your use only, never mention them):\n{ctx}\n\n"
            f"Question: {question}\n\n"
            "Answer directly in your own words. Do not mention notes, passages or sources, "
            f"and do not add details that the notes don't state.{lang_instruction}"
        )
    else:
        import random

        picks = ", ".join(random.sample(TOPICS, min(3, len(TOPICS))))  # noqa: F821
        user_prompt = (
            f"({HINTS.get(label, HINTS['general_chat'])})\n"  # noqa: F821
            f"Suggested topics: {picks}\n\nUser message: {question}{lang_instruction}"
        )

    msgs = [{"role": "system", "content": SYSTEM}]  # noqa: F821
    for uq, ba in pairs[-3:]:
        msgs += [{"role": "user", "content": uq}, {"role": "assistant", "content": ba}]
    msgs.append({"role": "user", "content": user_prompt})

    r = ollama.chat(  # noqa: F821
        model="llama3.1:8b",
        messages=msgs,
        options={"temperature": 0.2},
        keep_alive=-1,
    )
    reply = _safe_clean(r["message"]["content"])
    sources = [chunks[i]["source"] for i in idx]  # noqa: F821
    return reply, sources, (label, round(float(p), 2))


# Pre-warm Llama 3.1 8B in VRAM and pin with keep_alive=-1 so it stays ~3-6s fast during demos
try:
    import gc, torch

    gc.collect()
    if torch.cuda.is_available():
        torch.cuda.empty_cache()
    ollama.chat(  # noqa: F821
        model="llama3.1:8b",
        messages=[{"role": "user", "content": "hi"}],
        options={"num_predict": 1},
        keep_alive=-1,
    )
except Exception as warm_exc:
    print("Warm-up note:", warm_exc)


# 2. FastAPI app
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn

app = FastAPI(title="Forgotten India Guide API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    question: str
    history: list = []
    lang: str = "en"
    visitor_language: str = "English"


@app.get("/health")
def health():
    return {"status": "ok", "chunks": len(chunks)}  # noqa: F821


@app.post("/chat")
def chat_endpoint(req: ChatRequest):
    reply, sources, (label, conf) = answer_api(
        req.question,
        history=req.history,
        lang=req.lang,
        visitor_language=req.visitor_language,
    )
    return {
        "answer": reply,
        "sources": sources,
        "intent": label,
        "confidence": conf,
    }


threading.Thread(
    target=lambda: uvicorn.run(app, host="127.0.0.1", port=8000, log_level="warning"),
    daemon=True,
).start()
time.sleep(2)

# 3. Open Cloudflare Quick Tunnel (no account required)
subprocess.run(
    [
        "bash",
        "-lc",
        "which cloudflared >/dev/null || (curl -fsSL -o /usr/local/bin/cloudflared https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 && chmod +x /usr/local/bin/cloudflared)",
    ],
    check=True,
)
tunnel_proc = subprocess.Popen(
    ["cloudflared", "tunnel", "--url", "http://127.0.0.1:8000", "--no-autoupdate"],
    stdout=subprocess.PIPE,
    stderr=subprocess.STDOUT,
    text=True,
)

public_url = None
for line in iter(tunnel_proc.stdout.readline, ""):
    m = re.search(r"https://[a-z0-9-]+\.trycloudflare\.com", line)
    if m:
        public_url = m.group(0)
        break

print("=" * 60)
print("LIVE CHATBOT URL:", public_url)
print("=" * 60)

# Optional: set these two variables above if you want Colab to auto-update your backend on startup:
# FI_BACKEND_URL = "https://your-render-api.onrender.com"
# FI_REGISTER_SECRET = "your-secret"
if public_url and "FI_BACKEND_URL" in globals() and globals().get("FI_BACKEND_URL"):
    reg_req = urllib.request.Request(
        f"{globals()['FI_BACKEND_URL'].rstrip('/')}/api/guide/register/",
        data=json.dumps({"api_url": public_url}).encode("utf-8"),
        method="POST",
        headers={
            "Content-Type": "application/json",
            "X-Guide-Secret": globals().get("FI_REGISTER_SECRET", ""),
        },
    )
    with urllib.request.urlopen(reg_req, timeout=15) as reg_resp:
        print("Registered live URL with backend:", reg_resp.read().decode("utf-8"))
