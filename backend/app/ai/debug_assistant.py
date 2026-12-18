from app.ai.classifier import CATEGORIES, classify
from app.ai.llm import ask_llm, parse_json

DISCLAIMER = "AI-generated suggestions. These are hypotheses, not confirmed root causes."

CHECKS = {
    "steps to reproduce": ["step", "reproduce", "1.", "when i", "after"],
    "expected behaviour": ["expected", "should"],
    "actual behaviour": ["actual", "instead", "but", "however"],
    "environment (browser/OS/version)": ["chrome", "firefox", "safari", "windows", "linux", "mac", "android", "ios", "version", "node", "python"],
    "error message or logs": ["error", "exception", "traceback", "log", "stack"],
}
HINTS = {
    "Authentication": (["Token expiry or signing-key mismatch", "Password hash verification failing", "Auth request hanging on a blocked DB/network call"],
                       ["Inspect the login request in the network tab", "Check backend auth logs for the same timestamp", "Verify token payload and expiry"],
                       ["Login with valid credentials", "Login with wrong password returns 401", "Expired token is rejected"]),
    "Database": (["Missing index or slow query", "Unhandled constraint violation", "Connection pool exhaustion"],
                 ["Enable query logging and run EXPLAIN on the slow query", "Check pool size and open connections"],
                 ["Insert violating a unique constraint returns a clean error", "Query returns within agreed latency on seeded data"]),
    "Performance": (["N+1 queries or unbounded loops", "Large payloads without pagination", "Blocking call on the request path"],
                    ["Profile the endpoint", "Compare timings with a smaller data set"],
                    ["Endpoint responds under target latency with realistic data"]),
}
DEFAULT_HINT = (["Recent change introduced a regression", "Unexpected input not validated", "Environment or configuration difference"],
                ["Reproduce locally with the reported steps", "Check recent commits touching this area", "Add logging around the failing path"],
                ["Regression test reproducing the reported steps", "Boundary/empty-input tests"])


def _fallback(title: str, description: str) -> dict:
    text = f"{title} {description}".lower()
    category = classify(title, description)["category"]
    causes, steps, tests = HINTS.get(category, DEFAULT_HINT)
    missing = [name for name, kws in CHECKS.items() if not any(k in text for k in kws)]
    return {"possible_causes": causes, "debugging_steps": steps, "suggested_tests": tests,
            "possible_solutions": ["Fix once the root cause is confirmed by reproducing the issue."],
            "missing_information": missing}


def debug_assistance(title: str, description: str) -> dict:
    system = ("You are a senior debugging assistant. Reply with ONLY JSON with string-array keys: "
              "possible_causes, debugging_steps, suggested_tests, possible_solutions, missing_information. "
              "Phrase causes as hypotheses; never claim certainty.")
    parsed = parse_json(ask_llm(system, f"Title: {title}\nDescription: {description}", 1000))
    keys = ("possible_causes", "debugging_steps", "suggested_tests", "possible_solutions", "missing_information")
    if parsed and all(isinstance(parsed.get(k), list) for k in keys):
        return {**{k: parsed[k] for k in keys}, "source": "llm", "disclaimer": DISCLAIMER}
    return {**_fallback(title, description), "source": "local-rules", "disclaimer": DISCLAIMER}
