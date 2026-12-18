from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Issue, Project, ProjectMember, User


def accessible_project_ids(user: User):
    """Subquery of project ids the user may see (admins: all)."""
    if user.role == "admin":
        return select(Project.id)
    return select(ProjectMember.project_id).where(ProjectMember.user_id == user.id)


def is_member(db: Session, project_id: int, user: User) -> bool:
    if user.role == "admin":
        return True
    return db.get(ProjectMember, (project_id, user.id)) is not None


def get_project_for_user(db: Session, project_id: int, user: User) -> Project:
    project = db.get(Project, project_id)
    if not project:
        raise HTTPException(404, "Project not found")
    if not is_member(db, project_id, user):
        raise HTTPException(403, "You are not a member of this project")
    return project


def can_manage_project(project: Project, user: User) -> bool:
    return user.role == "admin" or (user.role == "project_manager" and project.owner_id == user.id)


def get_issue_for_user(db: Session, issue_id: int, user: User) -> Issue:
    issue = db.get(Issue, issue_id)
    if not issue:
        raise HTTPException(404, "Issue not found")
    if not is_member(db, issue.project_id, user):
        raise HTTPException(403, "You do not have access to this issue")
    return issue
