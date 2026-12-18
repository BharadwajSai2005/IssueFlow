"""Thin, optional LLM client. Returns None when no provider is configured,
so callers can fall back to deterministic local logic and label the result honestly."""
import json
import re

import httpx

from app.core.config import settings


def llm_available() -> bool:
    return settings.AI_PROVIDER == "anthropic" and bool(settings.ANTHROPIC_API_KEY)


def ask_llm(system: str, user: str, max_tokens: int = 800) -> str | None:
    if not llm_available():
        return None
    try:
        r = httpx.post(
            "https://api.anthropic.com/v1/messages",
            headers={"x-api-key": settings.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01"},
            json={"model": settings.AI_MODEL, "max_tokens": max_tokens, "system": system,
                  "messages": [{"role": "user", "content": user}]},
            timeout=30,
        )
        r.raise_for_status()
        return r.json()["content"][0]["text"]
    except (httpx.HTTPError, KeyError, IndexError):
        return None  # caller falls back to the local implementation


def parse_json(text: str | None) -> dict | None:
    if not text:
        return None
    match = re.search(r"\{.*\}", text, re.S)
    try:
        return json.loads(match.group(0)) if match else None
    except json.JSONDecodeError:
        return None
