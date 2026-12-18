from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import DeveloperSkill, User
from app.schemas import UserOut, UserUpdate

router = APIRouter(prefix="/api/users", tags=["users"])


@router.get("/", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return [UserOut.from_user(u) for u in db.scalars(select(User).order_by(User.full_name))]


@router.get("/{user_id}", response_model=UserOut)
def get_user(user_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(404, "User not found")
    return UserOut.from_user(user)


@router.put("/{user_id}", response_model=UserOut)
def update_user(user_id: int, data: UserUpdate, db: Session = Depends(get_db),
                current: User = Depends(get_current_user)):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(404, "User not found")
    if current.role != "admin" and current.id != user_id:
        raise HTTPException(403, "You can only edit your own profile")
    if (data.role is not None or data.is_active is not None) and current.role != "admin":
        raise HTTPException(403, "Only admins can change roles or activation")
    if data.full_name is not None:
        user.full_name = data.full_name
    if data.role is not None:
        user.role = data.role
    if data.is_active is not None:
        user.is_active = data.is_active
    if data.skills is not None:
        # Diff against existing rows: replacing the whole list makes SQLAlchemy INSERT before
        # DELETE, which violates the unique (user_id, skill) constraint on repeated saves.
        wanted = {s.strip().lower() for s in data.skills if s.strip()}
        existing = {row.skill: row for row in user.skills}
        for name, row in existing.items():
            if name not in wanted:
                user.skills.remove(row)
        for name in sorted(wanted - existing.keys()):
            user.skills.append(DeveloperSkill(skill=name))
    db.commit()
    db.refresh(user)
    return UserOut.from_user(user)