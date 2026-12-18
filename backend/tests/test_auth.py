from tests.conftest import register


def test_register_and_login(client):
    user, _ = register(client, "a@b.com")
    assert user["role"] == "admin"  # first user bootstraps as admin
    r = client.post("/api/auth/login", json={"email": "a@b.com", "password": "password123"})
    assert r.status_code == 200 and r.json()["access_token"]


def test_second_user_cannot_self_register_as_admin(client):
    register(client, "a@b.com")
    r = client.post("/api/auth/register", json={"email": "c@d.com", "full_name": "Cee Dee",
                                                "password": "password123", "role": "admin"})
    assert r.status_code == 422


def test_duplicate_email_rejected(client):
    register(client, "a@b.com")
    r = client.post("/api/auth/register", json={"email": "a@b.com", "full_name": "Again",
                                                "password": "password123"})
    assert r.status_code == 409


def test_invalid_credentials(client):
    register(client, "a@b.com")
    r = client.post("/api/auth/login", json={"email": "a@b.com", "password": "wrong-password"})
    assert r.status_code == 401


def test_protected_endpoints_require_token(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/issues/").status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer junk"}).status_code == 401


def test_me_returns_profile(client):
    _, h = register(client, "a@b.com", "Ann")
    assert client.get("/api/auth/me", headers=h).json()["full_name"] == "Ann"


def test_saving_skills_repeatedly_does_not_fail(client):
    user, h = register(client, "a@b.com", "Ann")
    url = f"/api/users/{user['id']}"
    for _ in range(3):
        r = client.put(url, json={"skills": ["Python", "react", "python"]}, headers=h)
        assert r.status_code == 200 and r.json()["skills"] == ["python", "react"]
    r = client.put(url, json={"skills": ["react", "sql"]}, headers=h)
    assert r.json()["skills"] == ["react", "sql"]