# IssueFlow — AI-Powered Issue Tracking and Bug Management

IssueFlow is a simplified Jira with AI-assisted bug triage: classification, semantic duplicate detection,
a debugging assistant and transparent developer-assignment scoring.

## Problem statement
Teams lose time on bug reports that are vague, duplicated or assigned to whoever is available rather than whoever
is best placed. IssueFlow centralises projects and issues, and adds AI hints that a human always reviews.

## Key features
- JWT auth, role-based access (admin, project manager, developer, tester) enforced **in the backend**
- Projects with members, issues with comments, attachments, activity history, filters, sorting, pagination
- Drag-and-drop Kanban board that persists status changes
- AI: bug classification, duplicate detection, debugging assistant, developer recommendations
- Dashboard and analytics (Recharts) driven by real database queries

## Tech stack
React + Vite + Tailwind + Recharts · FastAPI + SQLAlchemy + Alembic · PostgreSQL · scikit-learn / sentence-transformers · Docker + GitHub Actions

## Architecture
```mermaid
flowchart LR
  UI[React SPA] -->|REST + JWT| API[FastAPI routers]
  API --> SVC[Access control + activity services]
  API --> AI[ai/: classifier, duplicates, assignment, debug]
  SVC --> DB[(PostgreSQL)]
  AI --> DB
  AI -.optional.-> LLM[LLM API]
  AI -.optional.-> ST[sentence-transformers]
```

## Database design
```mermaid
erDiagram
  users ||--o{ developer_skills : has
  users ||--o{ project_members : joins
  projects ||--o{ project_members : has
  projects ||--o{ issues : contains
  users ||--o{ issues : "reports / assigned"
  issues ||--o{ comments : has
  issues ||--o{ issue_activities : logs
  issues ||--o{ attachments : has
```
Composite primary key on `project_members`, unique `(user_id, skill)`, index on `(project_id, status)` for board/list queries,
cascading deletes from issue to comments/activities/attachments.

## AI features (how they work)
| Feature | Implementation |
|---|---|
| Duplicate detection | Embed title+description → **hand-written cosine similarity** → rank within the project. TF-IDF by default; `USE_SENTENCE_TRANSFORMERS=true` for semantic embeddings |
| Developer recommendation | Score /100 = 40 skills + 30 same-category experience + 20 availability (open workload) + 10 project familiarity. Breakdown and reason returned; the manager decides |
| Classification & debugging assistant | LLM when `AI_PROVIDER=anthropic` and a key is set, otherwise a deterministic rule-based fallback. Every response carries `source` (`llm` or `local-rules`) and is labelled unverified |

## Run locally
```bash
# Backend (needs PostgreSQL; or point DATABASE_URL at SQLite for a quick try)
cd backend && python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp ../.env.example ../.env   # edit values
alembic upgrade head
uvicorn app.main:app --reload          # docs: http://localhost:8000/docs

# Frontend
cd frontend && npm install && npm run dev   # http://localhost:5173
```
The first registered user becomes **admin**; promote others on the Team page.

## Docker
```bash
cp .env.example .env && docker compose up --build
```
App: http://localhost:5173 · API docs: http://localhost:8000/docs

## Tests
```bash
cd backend && pytest -q       # uses a separate SQLite test database
cd frontend && npm test
```

## Sample workflow
1. Register (first user = admin) → create a project → register a developer and add them as a member.
2. Open *New issue*, describe a bug, click *Classify and check duplicates*, apply or edit suggestions, create.
3. Manager opens the issue → *Recommend assignee* → assigns. Developer drags the card across the Kanban board.
4. Dashboard and Analytics update from the database.

## Deployment
Deploy the Docker images (e.g. Render/Railway/Fly.io) with a managed PostgreSQL, set the env vars from `.env.example`,
build the frontend with `VITE_API_URL` pointing at the public API and set `CORS_ORIGINS` to the frontend URL.

## Future enhancements
Store embeddings in pgvector, refresh tokens, email notifications, dark mode, sprint planning, WebSocket live board updates.
