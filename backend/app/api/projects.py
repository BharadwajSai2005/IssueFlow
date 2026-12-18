from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.models import Issue, Project, ProjectMember, User
from app.schemas import MemberIn, ProjectIn, ProjectOut, ProjectUpdate, UserBrief
from app.services.access import accessible_project_ids, can_manage_project, get_project_for_user

router = APIRouter(prefix="/api/projects", tags=["projects"])


def to_out(db: Session, p: Project) -> ProjectOut:
    count = db.scalar(select(func.count(Issue.id)).where(Issue.project_id == p.id))
    return ProjectOut(
        id=p.id, name=p.name, description=p.description, owner=UserBrief.model_validate(p.owner),
        start_date=p.start_date, due_date=p.due_date, status=p.status, created_at=p.created_at,
        members=[UserBrief.model_validate(m.user) for m in p.members], issue_count=count or 0)


@router.post("/", response_model=ProjectOut, status_code=201)
def create_project(data: ProjectIn, db: Session = Depends(get_db),
                   user: User = Depends(require_roles("admin", "project_manager"))):
    owner_id = user.id
    if data.owner_id and data.owner_id != user.id:
        if user.role != "admin":
            raise HTTPException(403, "Only admins can assign another project manager")
        owner = db.get(User, data.owner_id)
        if not owner or owner.role not in ("admin", "project_manager"):
            raise HTTPException(400, "Owner must be a project manager or admin")
        owner_id = owner.id
    project = Project(name=data.name, description=data.description, start_date=data.start_date,
                      due_date=data.due_date, owner_id=owner_id)
    project.members = [ProjectMember(user_id=owner_id)]
    db.add(project)
    db.commit()
    db.refresh(project)
    return to_out(db, project)


@router.get("/", response_model=list[ProjectOut])
def list_projects(q: str | None = None, status: str | None = None, db: Session = Depends(get_db),
                  user: User = Depends(get_current_user)):
    stmt = select(Project).where(Project.id.in_(accessible_project_ids(user))).order_by(Project.created_at.desc())
    if q:
        stmt = stmt.where(Project.name.ilike(f"%{q}%"))
    if status:
        stmt = stmt.where(Project.status == status)
    return [to_out(db, p) for p in db.scalars(stmt)]


@router.get("/{project_id}", response_model=ProjectOut)
def get_project(project_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return to_out(db, get_project_for_user(db, project_id, user))


@router.put("/{project_id}", response_model=ProjectOut)
def update_project(project_id: int, data: ProjectUpdate, db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    project = get_project_for_user(db, project_id, user)
    if not can_manage_project(project, user):
        raise HTTPException(403, "Only the project manager or an admin can edit this project")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(project, field, value)
    db.commit()
    db.refresh(project)
    return to_out(db, project)


@router.delete("/{project_id}", response_model=ProjectOut)
def archive_project(project_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """Soft delete: projects are archived so issue history is preserved."""
    project = get_project_for_user(db, project_id, user)
    if not can_manage_project(project, user):
        raise HTTPException(403, "Only the project manager or an admin can archive this project")
    project.status = "archived"
    db.commit()
    return to_out(db, project)


@router.post("/{project_id}/members", response_model=ProjectOut, status_code=201)
def add_member(project_id: int, data: MemberIn, db: Session = Depends(get_db),
               user: User = Depends(get_current_user)):
    project = get_project_for_user(db, project_id, user)
    if not can_manage_project(project, user):
        raise HTTPException(403, "Only the project manager or an admin can manage members")
    if not db.get(User, data.user_id):
        raise HTTPException(404, "User not found")
    if not db.get(ProjectMember, (project_id, data.user_id)):
        db.add(ProjectMember(project_id=project_id, user_id=data.user_id))
        db.commit()
        db.refresh(project)
    return to_out(db, project)


@router.delete("/{project_id}/members/{user_id}", response_model=ProjectOut)
def remove_member(project_id: int, user_id: int, db: Session = Depends(get_db),
                  user: User = Depends(get_current_user)):
    project = get_project_for_user(db, project_id, user)
    if not can_manage_project(project, user):
        raise HTTPException(403, "Only the project manager or an admin can manage members")
    if user_id == project.owner_id:
        raise HTTPException(400, "The project owner cannot be removed")
    member = db.get(ProjectMember, (project_id, user_id))
    if member:
        db.delete(member)
        db.commit()
        db.refresh(project)
    return to_out(db, project)
