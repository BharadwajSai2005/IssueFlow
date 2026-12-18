from tests.test_projects_issues import make_issue


def test_classify_returns_structured_unverified_result(client, world):
    r = client.post("/api/ai/classify", headers=world["dev"][1], json={
        "description": "Users cannot log into the application after entering valid credentials. "
                       "The login page keeps loading indefinitely."})
    body = r.json()
    assert r.status_code == 200
    assert body["category"] == "Authentication" and body["severity"] == "high"
    assert body["source"] == "local-rules" and body["verified"] is False


def test_ai_validation(client, world):
    assert client.post("/api/ai/classify", json={"description": "short"}, headers=world["dev"][1]).status_code == 422
    assert client.post("/api/ai/classify", json={"description": "long enough text here"}).status_code == 401


def test_duplicate_detection_finds_similar_issue(client, world):
    make_issue(client, world, title="Login page keeps loading", description="Cannot log in, spinner never stops")
    make_issue(client, world, title="Export CSV has wrong header", description="Header row shows column ids")
    r = client.post("/api/ai/duplicate-detection", headers=world["dev"][1], json={
        "project_id": world["project"]["id"], "title": "Login loading forever",
        "description": "Cannot log in, the login page spinner never stops"})
    matches = r.json()["matches"]
    assert matches and matches[0]["title"] == "Login page keeps loading"


def test_duplicate_detection_respects_project_access(client, world):
    r = client.post("/api/ai/duplicate-detection", headers=world["outsider"][1],
                    json={"project_id": world["project"]["id"], "title": "anything"})
    assert r.status_code == 403


def test_developer_recommendations_prefer_skilled_low_workload(client, world):
    dev, dh = world["dev"]
    client.put(f"/api/users/{dev['id']}", json={"skills": ["Authentication", "python"]}, headers=dh)
    r = client.post("/api/ai/developer-recommendations", headers=world["manager"][1], json={
        "project_id": world["project"]["id"], "title": "Authentication bug", "description": "python login fails"})
    recs = r.json()["recommendations"]
    assert recs[0]["user_id"] == dev["id"] and recs[0]["score"] > 0 and "skills" in recs[0]["breakdown"]


def test_debug_assistance_is_labelled_and_lists_missing_info(client, world):
    issue = make_issue(client, world).json()
    r = client.post("/api/ai/debug-assistance", json={"issue_id": issue["id"]}, headers=world["dev"][1]).json()
    assert "AI-generated" in r["disclaimer"] and r["source"] == "local-rules"
    assert r["missing_information"]


def test_dashboard_analytics_reflect_database(client, world):
    make_issue(client, world, priority="critical")
    make_issue(client, world)
    d = client.get("/api/analytics/dashboard", headers=world["manager"][1]).json()
    assert d["totals"]["issues"] == 2 and d["totals"]["critical"] == 1 and d["totals"]["projects"] == 1
    assert sum(x["value"] for x in d["by_status"]) == 2
    assert client.get("/api/analytics/dashboard", headers=world["outsider"][1]).json()["totals"]["issues"] == 0


def test_project_analytics_access(client, world):
    pid = world["project"]["id"]
    assert client.get(f"/api/analytics/projects/{pid}", headers=world["manager"][1]).status_code == 200
    assert client.get(f"/api/analytics/projects/{pid}", headers=world["outsider"][1]).status_code == 403
