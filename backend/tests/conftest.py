import os

# Separate test database (SQLite file) — set before the app is imported.
os.environ["DATABASE_URL"] = "sqlite:///./test_issueflow.db"
os.environ["SECRET_KEY"] = "test-secret"
os.environ["AI_PROVIDER"] = "none"
os.environ["UPLOAD_DIR"] = "/tmp/issueflow_test_uploads"

import pytest
from fastapi.testclient import TestClient

from app.core.database import Base, engine
from app.main import app


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield


@pytest.fixture
def client():
    return TestClient(app)


def register(client, email, name="Test User", role="developer"):
    r = client.post("/api/auth/register", json={"email": email, "full_name": name,
                                                "password": "password123", "role": role})
    assert r.status_code == 201, r.text
    data = r.json()
    return data["user"], {"Authorization": f"Bearer {data['access_token']}"}


@pytest.fixture
def world(client):
    """admin (first user), manager, developer, outsider and one project with manager+developer."""
    admin, ah = register(client, "admin@x.com", "Admin")
    manager, mh = register(client, "pm@x.com", "Pat Manager")
    client.put(f"/api/users/{manager['id']}", json={"role": "project_manager"}, headers=ah)
    dev, dh = register(client, "dev@x.com", "Dana Dev")
    outsider, oh = register(client, "out@x.com", "Olly Outsider")
    project = client.post("/api/projects/", json={"name": "Alpha"}, headers=mh).json()
    client.post(f"/api/projects/{project['id']}/members", json={"user_id": dev["id"]}, headers=mh)
    return dict(admin=(admin, ah), manager=(manager, mh), dev=(dev, dh), outsider=(outsider, oh), project=project)
