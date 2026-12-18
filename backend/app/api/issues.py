import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import Attachment, Issue, IssueActivity, User
from app.schemas import (ActivityOut, AssignIn, AttachmentOut, IssueIn, IssueOut, IssuePage,
                         IssueUpdate, StatusIn)
from app.services import activity
from app.services.access import (accessible_project_ids, can_manage_project, get_issue_for_user,
                                 get_project_for_user, is_member)

router = APIRouter(prefix="/api/issues", tags=["issues"])

PRIORITY_RANK = case({"critical": 4, "high": 3, "medium": 2, "low": 1}, value=Issue.priority, else_=0)
ALLOWED_UPLOADS = {"image/png", "image/jpeg", "image/gif", "text/plain", "application/pdf", "application/json"}


@router.post("/", response_model=IssueOut, status_code=201)
def create_issue(data: IssueIn, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    project = get_project_for_user(db, data.project_id, user)
    if project.status == "archived":
        raise HTTPException(400, "Cannot add issues to an archived project")
    assignee_id = None
    if data.assignee_id:
        if not can_manage_project(project, user):
            raise HTTPException(403, "Only the project manager can assign issues")
        assignee = db.get(User, data.assignee_id)
        if not assignee or not is_member(db, project.id, assignee):
            raise HTTPException(400, "Assignee must be a project member")
        assignee_id = data.assignee_id
    issue = Issue(**data.model_dump(exclude={"assignee_id"}), reporter_id=user.id, assignee_id=assignee_id,
                  status="todo" if assignee_id else "open")
    db.add(issue)
    db.flush()
    activity.log(db, issue.id, user.id, "created")
    if assignee_id:
        activity.log(db, issue.id, user.id, "assigned", "assignee", None, assignee_id)
    db.commit()
    db.refresh(issue)
    return issue


@router.get("/", response_model=IssuePage)
def list_issues(
    q: str | None = None, status: str | None = None, priority: str | None = None,
    type: str | None = None, project_id: int | None = None, assignee_id: int | None = None,
    mine: bool = False, sort: str = Query("created_desc", pattern="^(created_desc|created_asc|priority_desc|priority_asc)$"),
    page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db), user: User = Depends(get_current_user),
):
    stmt = select(Issue).where(Issue.project_id.in_(accessible_project_ids(user)))
    if q:
        like = f"%{q}%"
        stmt = stmt.where(or_(Issue.title.ilike(like), Issue.description.ilike(like)))
    for column, value in ((Issue.status, status), (Issue.priority, priority), (Issue.type, type),
                          (Issue.project_id, project_id), (Issue.assignee_id, assignee_id)):
        if value is not None:
            stmt = stmt.where(column == value)
    if mine:
        stmt = stmt.where(Issue.assignee_id == user.id)
    order = {"created_desc": Issue.created_at.desc(), "created_asc": Issue.created_at.asc(),
             "priority_desc": PRIORITY_RANK.desc(), "priority_asc": PRIORITY_RANK.asc()}[sort]
    total = db.scalar(select(func.count()).select_from(stmt.subquery()))
    items = db.scalars(stmt.order_by(order, Issue.id.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return IssuePage(items=items, total=total, page=page, page_size=page_size)


@router.get("/{issue_id}", response_model=IssueOut)
def get_issue(issue_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return get_issue_for_user(db, issue_id, user)


def _can_edit(issue: Issue, project, user: User) -> bool:
    return can_manage_project(project, user) or user.id in (issue.reporter_id, issue.assignee_id)


@router.put("/{issue_id}", response_model=IssueOut)
def update_issue(issue_id: int, data: IssueUpdate, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    issue = get_issue_for_user(db, issue_id, user)
    if not _can_edit(issue, issue.project, user):
        raise HTTPException(403, "You cannot edit this issue")
    for field, value in data.model_dump(exclude_unset=True).items():
        old = getattr(issue, field)
        if old != value:
            action = "priority_changed" if field == "priority" else "updated"
            activity.log(db, issue.id, user.id, action, field, old, value)
            setattr(issue, field, value)
    db.commit()
    db.refresh(issue)
    return issue


@router.delete("/{issue_id}", status_code=204)
def delete_issue(issue_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    issue = get_issue_for_user(db, issue_id, user)
    if not (can_manage_project(issue.project, user) or issue.reporter_id == user.id):
        raise HTTPException(403, "Only the reporter or project manager can delete this issue")
    db.delete(issue)
    db.commit()


@router.patch("/{issue_id}/status", response_model=IssueOut)
def change_status(issue_id: int, data: StatusIn, db: Session = Depends(get_db),
                  user: User = Depends(get_current_user)):
    issue = get_issue_for_user(db, issue_id, user)
    if issue.status != data.status:
        activity.log(db, issue.id, user.id, "status_changed", "status", issue.status, data.status)
        issue.status = data.status
        db.commit()
        db.refresh(issue)
    return issue


@router.patch("/{issue_id}/assign", response_model=IssueOut)
def assign_issue(issue_id: int, data: AssignIn, db: Session = Depends(get_db),
                 user: User = Depends(get_current_user)):
    issue = get_issue_for_user(db, issue_id, user)
    if not can_manage_project(issue.project, user):
        raise HTTPException(403, "Only the project manager or an admin can assign issues")
    if data.assignee_id is not None:
        assignee = db.get(User, data.assignee_id)
        if not assignee or not is_member(db, issue.project_id, assignee):
            raise HTTPException(400, "Assignee must be a project member")
    activity.log(db, issue.id, user.id, "assigned", "assignee", issue.assignee_id, data.assignee_id)
    issue.assignee_id = data.assignee_id
    if data.assignee_id and issue.status == "open":
        issue.status = "todo"
    db.commit()
    db.refresh(issue)
    return issue


@router.get("/{issue_id}/activity", response_model=list[ActivityOut])
def issue_activity(issue_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_issue_for_user(db, issue_id, user)
    return db.scalars(select(IssueActivity).where(IssueActivity.issue_id == issue_id)
                      .order_by(IssueActivity.created_at.desc(), IssueActivity.id.desc())).all()


@router.post("/{issue_id}/attachments", response_model=AttachmentOut, status_code=201)
async def upload_attachment(issue_id: int, file: UploadFile = File(...), db: Session = Depends(get_db),
                            user: User = Depends(get_current_user)):
    issue = get_issue_for_user(db, issue_id, user)
    if file.content_type not in ALLOWED_UPLOADS:
        raise HTTPException(415, "File type not allowed")
    content = await file.read(settings.MAX_UPLOAD_MB * 1024 * 1024 + 1)
    if len(content) > settings.MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(413, f"File exceeds {settings.MAX_UPLOAD_MB} MB limit")
    Path(settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)
    stored = f"{uuid.uuid4().hex}{Path(file.filename or '').suffix[:10]}"
    (Path(settings.UPLOAD_DIR) / stored).write_bytes(content)
    att = Attachment(issue_id=issue.id, uploader_id=user.id, filename=Path(file.filename or "file").name,
                     stored_name=stored, content_type=file.content_type, size_bytes=len(content))
    db.add(att)
    db.commit()
    db.refresh(att)
    return att


@router.get("/{issue_id}/attachments", response_model=list[AttachmentOut])
def list_attachments(issue_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_issue_for_user(db, issue_id, user)
    return db.scalars(select(Attachment).where(Attachment.issue_id == issue_id)).all()


@router.get("/attachments/{attachment_id}/download")
def download_attachment(attachment_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    att = db.get(Attachment, attachment_id)
    if not att:
        raise HTTPException(404, "Attachment not found")
    get_issue_for_user(db, att.issue_id, user)
    return FileResponse(Path(settings.UPLOAD_DIR) / att.stored_name, filename=att.filename,
                        media_type=att.content_type)
