"""Bug classification: LLM when configured, otherwise a transparent keyword-rule fallback."""
from app.ai.llm import ask_llm, parse_json

CATEGORIES = {
    "Authentication": ["login", "log in", "password", "token", "jwt", "session", "sign in", "signup", "logout", "credentials", "oauth"],
    "Database": ["database", "sql", "query", "migration", "deadlock", "constraint", "duplicate key", "transaction"],
    "Performance": ["slow", "timeout", "latency", "memory leak", "cpu", "loading indefinitely", "lag", "freez"],
    "UI/UX": ["button", "layout", "css", "display", "alignment", "mobile", "responsive", "modal", "page renders", "style"],
    "API": ["api", "endpoint", "500", "404", "request", "response", "status code", "cors"],
    "Security": ["xss", "injection", "csrf", "vulnerab", "exposed", "unauthorized", "leak", "privilege"],
    "Payments": ["payment", "checkout", "invoice", "refund", "card", "billing"],
    "Notifications": ["email", "notification", "sms", "push"],
}
AREA = {"Authentication": "Authentication API", "Database": "Data layer", "Performance": "Backend performance",
        "UI/UX": "Frontend UI", "API": "REST API", "Security": "Security", "Payments": "Payments service",
        "Notifications": "Messaging service", "General": "Application core"}
CRITICAL_WORDS = ["data loss", "security breach", "all users", "production down", "cannot start", "corrupt"]
HIGH_WORDS = ["crash", "cannot", "can't", "unable", "fails", "failed", "indefinitely", "broken", "error", "exception"]
LOW_WORDS = ["typo", "cosmetic", "minor", "alignment", "color", "spacing"]


def _fallback(title: str, description: str) -> dict:
    text = f"{title} {description}".lower()
    scores = {c: sum(text.count(k) for k in kws) for c, kws in CATEGORIES.items()}
    category, best = max(scores.items(), key=lambda kv: kv[1])
    if best == 0:
        category = "General"
    if any(w in text for w in CRITICAL_WORDS):
        severity = "critical"
    elif any(w in text for w in HIGH_WORDS):
        severity = "high"
    elif any(w in text for w in LOW_WORDS):
        severity = "low"
    else:
        severity = "medium"
    first = (description.strip().split(".")[0] or title)[:140]
    return {"category": category, "severity": severity, "priority": severity,
            "technical_area": AREA[category], "summary": first}


def classify(title: str, description: str) -> dict:
    system = ("You classify software bug reports. Reply with ONLY JSON: "
              '{"category","severity","priority","technical_area","summary"}. '
              "severity and priority must be one of low, medium, high, critical.")
    parsed = parse_json(ask_llm(system, f"Title: {title}\nDescription: {description}"))
    valid = {"low", "medium", "high", "critical"}
    if parsed and parsed.get("severity") in valid and parsed.get("priority") in valid and parsed.get("category"):
        return {**{k: str(parsed.get(k, "")) for k in ("category", "technical_area", "summary")},
                "severity": parsed["severity"], "priority": parsed["priority"],
                "source": "llm", "verified": False}
    return {**_fallback(title, description), "source": "local-rules", "verified": False}
