from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import ai, analytics, auth, comments, issues, projects, users
from app.core.config import settings

app = FastAPI(title="IssueFlow API", version="1.0.0",
              description="AI-powered issue tracking and bug management platform")
app.add_middleware(CORSMiddleware, allow_origins=[o.strip() for o in settings.CORS_ORIGINS.split(",")],
                   allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

for module in (auth, users, projects, issues, comments, ai, analytics):
    app.include_router(module.router)


@app.get("/api/health", tags=["health"])
def health():
    return {"status": "ok"}
