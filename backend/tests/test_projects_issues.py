def make_issue(client, world, **extra):
    _, dh = world["dev"]
    body = {"title": "Login page loads forever", "description": "Users cannot log in with valid credentials",
            "project_id": world["project"]["id"], **extra}
    return client.post("/api/issues/", json=body, headers=dh)


def test_developer_cannot_create_project(client, world):
    r = client.post("/api/projects/", json={"name": "Nope"}, headers=world["dev"][1])
    assert r.status_code == 403


def test_manager_creates_project_and_outsider_blocked(client, world):
    pid = world["project"]["id"]
    assert client.get(f"/api/projects/{pid}", headers=world["dev"][1]).status_code == 200
    assert client.get(f"/api/projects/{pid}", headers=world["outsider"][1]).status_code == 403
    assert client.get("/api/projects/", headers=world["outsider"][1]).json() == []


def test_create_and_get_issue(client, world):
    r = make_issue(client, world, priority="high")
    assert r.status_code == 201
    issue = r.json()
    assert issue["status"] == "open" and issue["reporter"]["email"] == "dev@x.com"
    assert client.get(f"/api/issues/{issue['id']}", headers=world["manager"][1]).status_code == 200
    assert client.get(f"/api/issues/{issue['id']}", headers=world["outsider"][1]).status_code == 403


def test_outsider_cannot_create_issue(client, world):
    body = {"title": "Sneaky issue", "project_id": world["project"]["id"]}
    assert client.post("/api/issues/", json=body, headers=world["outsider"][1]).status_code == 403


def test_assignment_rules_and_activity(client, world):
    issue = make_issue(client, world).json()
    dev = world["dev"][0]
    url = f"/api/issues/{issue['id']}/assign"
    assert client.patch(url, json={"assignee_id": dev["id"]}, headers=world["dev"][1]).status_code == 403
    assert client.patch(url, json={"assignee_id": world["outsider"][0]["id"]},
                        headers=world["manager"][1]).status_code == 400
    r = client.patch(url, json={"assignee_id": dev["id"]}, headers=world["manager"][1])
    assert r.status_code == 200 and r.json()["assignee"]["id"] == dev["id"] and r.json()["status"] == "todo"
    acts = client.get(f"/api/issues/{issue['id']}/activity", headers=world["dev"][1]).json()
    assert {a["action"] for a in acts} >= {"created", "assigned"}


def test_status_update_is_logged(client, world):
    issue = make_issue(client, world).json()
    r = client.patch(f"/api/issues/{issue['id']}/status", json={"status": "in_progress"}, headers=world["dev"][1])
    assert r.json()["status"] == "in_progress"
    assert client.patch(f"/api/issues/{issue['id']}/status", json={"status": "bogus"},
                        headers=world["dev"][1]).status_code == 422
    acts = client.get(f"/api/issues/{issue['id']}/activity", headers=world["dev"][1]).json()
    assert any(a["action"] == "status_changed" and a["new_value"] == "in_progress" for a in acts)


def test_filter_search_sort_paginate(client, world):
    make_issue(client, world, title="Alpha bug", priority="low")
    make_issue(client, world, title="Beta crash", priority="critical")
    make_issue(client, world, title="Gamma slowdown", priority="high")
    h = world["manager"][1]
    page = client.get("/api/issues/?sort=priority_desc&page_size=2", headers=h).json()
    assert page["total"] == 3 and [i["priority"] for i in page["items"]] == ["critical", "high"]
    assert client.get("/api/issues/?q=crash", headers=h).json()["total"] == 1
    assert client.get("/api/issues/?priority=low", headers=h).json()["total"] == 1


def test_delete_requires_authorization(client, world):
    issue = make_issue(client, world).json()
    assert client.delete(f"/api/issues/{issue['id']}", headers=world["outsider"][1]).status_code == 403
    assert client.delete(f"/api/issues/{issue['id']}", headers=world["manager"][1]).status_code == 204


def test_comments(client, world):
    issue = make_issue(client, world).json()
    r = client.post(f"/api/comments/{issue['id']}", json={"body": "Looking into it"}, headers=world["dev"][1])
    assert r.status_code == 201
    assert client.post(f"/api/comments/{issue['id']}", json={"body": ""}, headers=world["dev"][1]).status_code == 422
    assert len(client.get(f"/api/comments/{issue['id']}", headers=world["manager"][1]).json()) == 1
    assert client.get(f"/api/comments/{issue['id']}", headers=world["outsider"][1]).status_code == 403


def test_attachment_validation(client, world):
    issue = make_issue(client, world).json()
    url = f"/api/issues/{issue['id']}/attachments"
    h = world["dev"][1]
    ok = client.post(url, files={"file": ("log.txt", b"hello", "text/plain")}, headers=h)
    assert ok.status_code == 201
    bad = client.post(url, files={"file": ("x.exe", b"MZ", "application/x-msdownload")}, headers=h)
    assert bad.status_code == 415
