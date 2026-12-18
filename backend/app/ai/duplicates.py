"""Semantic duplicate detection implemented by hand: embed -> cosine similarity -> rank.

Embedding backends:
  * sentence-transformers (all-MiniLM-L6-v2) when USE_SENTENCE_TRANSFORMERS=true
  * TF-IDF vectors (scikit-learn) as the lightweight default
"""
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings

_st_model = None


def cosine_similarity(a: np.ndarray, b: np.ndarray) -> float:
    denom = np.linalg.norm(a) * np.linalg.norm(b)
    return float(np.dot(a, b) / denom) if denom else 0.0


def embed(texts: list[str]) -> tuple[np.ndarray, str]:
    global _st_model
    if settings.USE_SENTENCE_TRANSFORMERS:
        try:
            if _st_model is None:
                from sentence_transformers import SentenceTransformer
                _st_model = SentenceTransformer("all-MiniLM-L6-v2")
            return np.asarray(_st_model.encode(texts)), "sentence-transformers"
        except ImportError:
            pass
    vec = TfidfVectorizer(stop_words="english", ngram_range=(1, 2), sublinear_tf=True)
    return vec.fit_transform(texts).toarray(), "tfidf"


def find_duplicates(db: Session, project_id: int, title: str, description: str,
                    exclude_issue_id: int | None = None, top_k: int = 5) -> dict:
    from app.models import Issue

    stmt = select(Issue).where(Issue.project_id == project_id)
    if exclude_issue_id:
        stmt = stmt.where(Issue.id != exclude_issue_id)
    existing = db.scalars(stmt.order_by(Issue.created_at.desc()).limit(500)).all()
    if not existing:
        return {"method": "none", "matches": []}
    texts = [f"{title}. {description}"] + [f"{i.title}. {i.description}" for i in existing]
    vectors, method = embed(texts)
    threshold = 0.6 if method == "sentence-transformers" else 0.25
    scored = [(cosine_similarity(vectors[0], vectors[k + 1]), issue) for k, issue in enumerate(existing)]
    matches = [{"issue_id": i.id, "title": i.title, "status": i.status, "similarity": round(s, 3)}
               for s, i in sorted(scored, key=lambda t: t[0], reverse=True)[:top_k] if s >= threshold]
    return {"method": method, "threshold": threshold, "matches": matches}
