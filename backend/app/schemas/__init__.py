from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

Role = Literal["admin", "project_manager", "developer", "tester"]
IssueType = Literal["bug", "feature", "improvement", "task"]
Priority = Literal["low", "medium", "high", "critical"]
Severity = Literal["low", "medium", "high", "critical"]
Status = Literal["open", "todo", "in_progress", "in_review", "resolved", "closed"]


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---- users / auth
class RegisterIn(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=8, max_length=72)
    role: Literal["developer", "tester"] = "developer"


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserBrief(ORM):
    id: int
    full_name: str
    email: EmailStr
    role: str


class UserOut(UserBrief):
    is_active: bool
    skills: list[str] = []

    @classmethod
    def from_user(cls, u):
        return cls(id=u.id, full_name=u.full_name, email=u.email, role=u.role,
                   is_active=u.is_active, skills=[s.skill for s in u.skills])


class UserUpdate(BaseModel):
    full_name: str | None = Field(None, min_length=2, max_length=120)
    role: Role | None = None          # admin only
    is_active: bool | None = None     # admin only
    skills: list[str] | None = None


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# ---- projects
class ProjectIn(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    description: str = ""
    start_date: date | None = None
    due_date: date | None = None
    owner_id: int | None = None  # admin only


class ProjectUpdate(BaseModel):
    name: str | None = Field(None, min_length=2, max_length=150)
    description: str | None = None
    start_date: date | None = None
    due_date: date | None = None
    status: Literal["active", "archived", "completed"] | None = None


class ProjectOut(ORM):
    id: int
    name: str
    description: str
    owner: UserBrief
    start_date: date | None
    due_date: date | None
    status: str
    created_at: datetime
    members: list[UserBrief] = []
    issue_count: int = 0


class MemberIn(BaseModel):
    user_id: int


# ---- issues
class IssueIn(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = ""
    project_id: int
    type: IssueType = "bug"
    priority: Priority = "medium"
    severity: Severity | None = None
    category: str | None = None
    labels: list[str] = []
    due_date: date | None = None
    assignee_id: int | None = None


class IssueUpdate(BaseModel):
    title: str | None = Field(None, min_length=3, max_length=200)
    description: str | None = None
    type: IssueType | None = None
    priority: Priority | None = None
    severity: Severity | None = None
    category: str | None = None
    labels: list[str] | None = None
    due_date: date | None = None


class IssueOut(ORM):
    id: int
    title: str
    description: str
    project_id: int
    reporter: UserBrief
    assignee: UserBrief | None
    type: str
    priority: str
    severity: str | None
    category: str | None
    status: str
    labels: list[str]
    due_date: date | None
    created_at: datetime
    updated_at: datetime


class IssuePage(BaseModel):
    items: list[IssueOut]
    total: int
    page: int
    page_size: int


class StatusIn(BaseModel):
    status: Status


class AssignIn(BaseModel):
    assignee_id: int | None


class CommentIn(BaseModel):
    body: str = Field(min_length=1, max_length=5000)


class CommentOut(ORM):
    id: int
    body: str
    author: UserBrief
    created_at: datetime


class ActivityOut(ORM):
    id: int
    action: str
    field: str | None
    old_value: str | None
    new_value: str | None
    user: UserBrief
    created_at: datetime


class AttachmentOut(ORM):
    id: int
    filename: str
    content_type: str
    size_bytes: int
    created_at: datetime


# ---- AI
class ClassifyIn(BaseModel):
    title: str = ""
    description: str = Field(min_length=10, max_length=5000)


class DuplicateIn(BaseModel):
    project_id: int
    title: str = Field(min_length=3)
    description: str = ""
    exclude_issue_id: int | None = None


class DebugIn(BaseModel):
    issue_id: int


class RecommendIn(BaseModel):
    project_id: int
    title: str = ""
    description: str = ""
    category: str | None = None
