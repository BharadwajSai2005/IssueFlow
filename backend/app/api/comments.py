from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import Comment, User
from app.schemas import CommentIn, CommentOut
from app.services.access import get_issue_for_user

router = APIRouter(prefix="/api/comments", tags=["comments"])


@router.post("/{issue_id}", response_model=CommentOut, status_code=201)
def add_comment(issue_id: int, data: CommentIn, db: Session = Depends(get_db),
                user: User = Depends(get_current_user)):
    get_issue_for_user(db, issue_id, user)
    comment = Comment(issue_id=issue_id, author_id=user.id, body=data.body.strip())
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return comment


@router.get("/{issue_id}", response_model=list[CommentOut])
def list_comments(issue_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    get_issue_for_user(db, issue_id, user)
    return db.scalars(select(Comment).where(Comment.issue_id == issue_id).order_by(Comment.created_at)).all()
