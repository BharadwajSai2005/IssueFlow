"""Transparent developer scoring. Total (0-100) =
   40 * skill match + 30 * category experience + 20 * availability + 10 * project familiarity
"""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Issue, ProjectMember, User

WEIGHTS = {"skills": 40, "experience": 30, "availability": 20, "familiarity": 10}
DONE = ("resolved", "closed")


def recommend_developers(db: Session, project_id: int, title: str, description: str,
                         category: str | None, top_n: int = 3) -> list[dict]:
    text = f"{title} {description} {category or ''}".lower()
    members = db.scalars(
        select(User).join(ProjectMember, ProjectMember.user_id == User.id)
        .where(ProjectMember.project_id == project_id, User.role.in_(("developer", "tester")), User.is_active)
    ).all()
    results = []
    for dev in members:
        skills = [s.skill for s in dev.skills]
        hits = [s for s in skills if s in text]
        skill_score = min(1.0, len(hits) / 2)
        same_cat = 0
        if category:
            same_cat = db.scalar(select(func.count(Issue.id)).where(
                Issue.assignee_id == dev.id, Issue.category == category, Issue.status.in_(DONE))) or 0
        exp_score = min(1.0, same_cat / 3)
        open_count = db.scalar(select(func.count(Issue.id)).where(
            Issue.assignee_id == dev.id, Issue.status.notin_(DONE))) or 0
        avail_score = max(0.0, 1 - open_count / 8)
        in_project = db.scalar(select(func.count(Issue.id)).where(
            Issue.assignee_id == dev.id, Issue.project_id == project_id, Issue.status.in_(DONE))) or 0
        fam_score = min(1.0, in_project / 5)
        parts = {"skills": skill_score, "experience": exp_score, "availability": avail_score, "familiarity": fam_score}
        total = round(sum(WEIGHTS[k] * v for k, v in parts.items()), 1)
        reasons = []
        if hits:
            reasons.append(f"matching skills ({', '.join(hits)})")
        if same_cat:
            reasons.append(f"resolved {same_cat} {category} issue(s) before")
        reasons.append(f"{open_count} open issue(s) currently assigned")
        if in_project:
            reasons.append(f"resolved {in_project} issue(s) in this project")
        results.append({"user_id": dev.id, "name": dev.full_name, "score": total,
                        "breakdown": {k: round(WEIGHTS[k] * v, 1) for k, v in parts.items()},
                        "reason": f"{dev.full_name} is suggested because of " + "; ".join(reasons) + "."})
    return sorted(results, key=lambda r: r["score"], reverse=True)[:top_n]
