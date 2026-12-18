from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.ai import assignment, classifier, debug_assistant, duplicates
from app.ai.llm import llm_available
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import User
from app.schemas import ClassifyIn, DebugIn, DuplicateIn, RecommendIn
from app.services.access import can_manage_project, get_issue_for_user, get_project_for_user

router = APIRouter(prefix="/api/ai", tags=["ai"])


@router.get("/status")
def ai_status(_: User = Depends(get_current_user)):
    return {"llm_configured": llm_available(),
            "note": "Using local rule-based fallback." if not llm_available() else "LLM provider active."}


@router.post("/classify")
def classify_bug(data: ClassifyIn, _: User = Depends(get_current_user)):
    return classifier.classify(data.title, data.description)


@router.post("/duplicate-detection")
def duplicate_detection(data: DuplicateIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_project_for_user(db, data.project_id, user)
    return duplicates.find_duplicates(db, data.project_id, data.title, data.description, data.exclude_issue_id)


@router.post("/debug-assistance")
def debug(data: DebugIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    issue = get_issue_for_user(db, data.issue_id, user)
    return debug_assistant.debug_assistance(issue.title, issue.description)


@router.post("/developer-recommendations")
def recommend(data: RecommendIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    project = get_project_for_user(db, data.project_id, user)
    recs = assignment.recommend_developers(db, project.id, data.title, data.description, data.category)
    return {"recommendations": recs, "can_assign": can_manage_project(project, user),
            "scoring": assignment.WEIGHTS}
