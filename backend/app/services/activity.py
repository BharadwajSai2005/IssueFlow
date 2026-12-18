from sqlalchemy.orm import Session

from app.models import IssueActivity


def log(db: Session, issue_id: int, user_id: int, action: str, field=None, old=None, new=None):
    db.add(IssueActivity(issue_id=issue_id, user_id=user_id, action=action, field=field,
                         old_value=None if old is None else str(old),
                         new_value=None if new is None else str(new)))
