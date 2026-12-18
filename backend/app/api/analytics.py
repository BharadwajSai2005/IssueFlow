from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import Issue, Project, User
from app.schemas import IssueOut
from app.services.access import accessible_project_ids, get_project_for_user

router = APIRouter(prefix="/api/analytics", tags=["analytics"])
DONE = ("resolved", "closed")


def _group(db: Session, column, where):
    rows = db.execute(select(column, func.count(Issue.id)).where(where).group_by(column)).all()
    return [{"name": r[0] or "unassigned", "value": r[1]} for r in rows]


def _created_over_time(db: Session, where, days=30):
    since = datetime.now(timezone.utc) - timedelta(days=days)
    issues = db.scalars(select(Issue.created_at).where(where, Issue.created_at >= since)).all()
    counts: dict[str, int] = {}
    for dt in issues:
        key = dt.date().isoformat()
        counts[key] = counts.get(key, 0) + 1
    return [{"date": d, "count": c} for d, c in sorted(counts.items())]


def _workload(db: Session, where):
    rows = db.execute(
        select(User.full_name, func.count(Issue.id)).join(Issue, Issue.assignee_id == User.id)
        .where(where, Issue.status.notin_(DONE)).group_by(User.full_name)
    ).all()
    return [{"name": n, "open_issues": c} for n, c in rows]


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ids = accessible_project_ids(user)
    where = Issue.project_id.in_(ids)

    def count(*conds):
        return db.scalar(select(func.count(Issue.id)).where(where, *conds)) or 0

    recent = db.scalars(select(Issue).where(where).order_by(Issue.created_at.desc()).limit(5)).all()
    completion = []
    for p in db.scalars(select(Project).where(Project.id.in_(ids), Project.status != "archived")):
        total = db.scalar(select(func.count(Issue.id)).where(Issue.project_id == p.id)) or 0
        done = db.scalar(select(func.count(Issue.id)).where(Issue.project_id == p.id, Issue.status.in_(DONE))) or 0
        completion.append({"name": p.name, "total": total, "done": done,
                           "percent": round(100 * done / total) if total else 0})
    return {
        "totals": {
            "projects": db.scalar(select(func.count()).select_from(select(Project.id).where(Project.id.in_(ids)).subquery())),
            "issues": count(),
            "open": count(Issue.status.in_(("open", "todo"))),
            "in_progress": count(Issue.status == "in_progress"),
            "resolved": count(Issue.status.in_(DONE)),
            "critical": count(Issue.priority == "critical", Issue.status.notin_(DONE)),
            "assigned_to_me": count(Issue.assignee_id == user.id, Issue.status.notin_(DONE)),
        },
        "by_status": _group(db, Issue.status, where),
        "by_priority": _group(db, Issue.priority, where),
        "created_over_time": _created_over_time(db, where),
        "project_completion": completion,
        "developer_workload": _workload(db, where),
        "recent_issues": [IssueOut.model_validate(i) for i in recent],
    }


@router.get("/projects/{project_id}")
def project_analytics(project_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_project_for_user(db, project_id, user)
    where = Issue.project_id == project_id
    total = db.scalar(select(func.count(Issue.id)).where(where)) or 0
    done = db.scalar(select(func.count(Issue.id)).where(where, Issue.status.in_(DONE))) or 0
    return {
        "total_issues": total, "completed": done,
        "completion_percent": round(100 * done / total) if total else 0,
        "by_status": _group(db, Issue.status, where),
        "by_priority": _group(db, Issue.priority, where),
        "by_type": _group(db, Issue.type, where),
        "created_over_time": _created_over_time(db, where),
        "developer_workload": _workload(db, where),
    }
