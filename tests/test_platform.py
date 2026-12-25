import pytest, os

os.environ["DATABASE_URL"] = os.getenv("TEST_DATABASE_URL", "sqlite:///test.db")
from app.db import *
from app.main import app, hits
from fastapi.testclient import TestClient


def client():
    return TestClient(
        app, base_url="https://testserver/api/v1/", headers={"x-opervia": "1"}
    )


@pytest.fixture(autouse=True)
def fresh():
    if engine.url.database not in {"test.db", "opervia_test"}:
        raise RuntimeError("Use an isolated database named test.db or opervia_test")
    meta.drop_all(engine)
    meta.create_all(engine)
    with Session(engine) as db:
        seed_roles(db)
        db.commit()
    hits.clear()


@pytest.fixture
def guest():
    a = client()
    assert a.post("auth/demo").is_success
    return a


def test_auth(guest):
    a = guest
    b = client()
    assert b.get("me").status_code == 401
    assert b.post("auth/demo").is_success
    w = a.get("me").json()["workspace"]["id"]
    assert b.post("workspaces/" + w + "/switch").status_code == 403
    assert (
        b.post("workspaces", json={"name": "cloud", "source": "aws"}).status_code == 403
    )
    assert a.post("auth/logout").is_success and a.get("me").status_code == 401


def test_login():
    a = client()
    data = dict(
        email="user@example.org",
        password="test-only-password",
        name="Test",
        workspace="Space",
    )
    assert a.post("auth/register", json=data).is_success
    assert a.post("workspaces", json={"name": "second", "source": "demo"}).is_success
    assert len(a.get("me").json()["spaces"]) == 2
    a.post("auth/logout")
    assert a.post("auth/login", json=data).is_success
    assert (
        a.post("auth/login", json={**data, "password": "bad-password-123"}).status_code
        == 401
    )
    assert TestClient(app).post("/api/v1/auth/demo").status_code == 403


def test_graph(guest):
    a = guest
    b = client()
    b.post("auth/demo")
    payload = {
        "name": "Draft",
        "items": [dict(id=k, name=k, x=1, z=0, type="EC2") for k in "ab"],
        "edges": [["a", "b"]],
    }
    assert a.post("designs", json={**payload, "edges": [["x", "b"]]}).status_code == 422
    result = a.post("designs", json=payload).json()
    assert result["number"] == 1
    assert b.get("versions/" + result["id"]).status_code == 404
    assert a.get("versions/" + result["id"]).json()["edges"] == payload["edges"]
    assert a.post("designs", json=payload).json()["number"] == 2
    assert len(a.get("resources?q=EC2").json()) == 2
    before = a.get("topology").json()
    r = a.post("simulations", json={"scenario": "Outage", "target": "demo-2"}).json()
    assert "demo-3" in r["affected"] and a.get("topology").json() == before


def test_discovery(guest, monkeypatch):
    from app.cloud import discover, ClientError
    from unittest.mock import MagicMock

    s = MagicMock()
    aws = s.client.return_value
    aws.can_paginate.return_value = False
    aws.describe_vpcs.return_value = {
        "Vpcs": [{"VpcId": "v1", "CidrBlock": "10.0.0.0/16"}]
    }
    aws.describe_subnets.return_value = {"Subnets": [{"SubnetId": "s1", "VpcId": "v1"}]}
    aws.describe_instances.return_value = {
        "Reservations": [
            {
                "Instances": [
                    {"InstanceId": "i1", "SubnetId": "s1", "State": {"Name": "running"}}
                ]
            }
        ]
    }
    aws.list_users.side_effect = ClientError(
        {"Error": {"Code": "AccessDenied"}}, "ListUsers"
    )
    aws.list_buckets.return_value = {"Buckets": [{"Name": "bucket"}]}
    aws.get_bucket_policy_status.return_value = {"PolicyStatus": {"IsPublic": True}}
    result = discover(s, "us-east-1", "123")
    assert (
        ("s1", "i1", "contains") in result[1]
        and "IAM · AccessDenied" in result[-1]
        and result[3][0][0] == "bucket"
    )
    assert guest.post("connections/sync").status_code == 400
    assert (
        guest.post(
            "connections",
            json={"arn": "arn:aws:iam::123456789012:role/test", "region": "us-east-1"},
        ).status_code
        == 403
    )


def test_workflow(guest, monkeypatch):
    from app import devops

    a = guest
    data = dict(repo="store", branch="main", target="staging", scenario="approval")
    key = a.post("deployments", json=data).json()["id"]
    monkeypatch.setattr(devops, "now", lambda: now() + 20)
    assert a.get("pipelines/" + key).json()["status"] == "Awaiting approval"
    assert a.post("pipelines/" + key + "/approve").json()["status"] == "Succeeded"
    key = a.post("deployments", json={**data, "scenario": "failure"}).json()["id"]
    assert a.get("pipelines/" + key).json()["status"] == "Failed"
    assert (
        a.post("plans", json=dict(name="bad", config={"provider": {}})).status_code
        == 422
    )
    assert a.post(
        "plans",
        json=dict(
            name="ok",
            config={
                "resource": {
                    "aws_s3_bucket": {"bucket": {"bucket": "opervia-artifacts"}}
                }
            },
        ),
    ).is_success


def test_ops(guest):
    a = guest
    key = a.post(
        "incidents", json=dict(title="Down", severity="High", assignee="Ops")
    ).json()["id"]
    assert a.post(
        "incidents/" + key,
        json=dict(note="Restored", assignee="Ops", status="Resolved"),
    ).is_success
    assert a.get("events").json()[0]["note"] == "Restored"
    assert a.post("alerts", json={"value": 92}).is_success
    assert a.post("budgets", json={"value": 50}).is_success
    assert a.get("notifications?q=exceeded").json()
    with Session(engine) as db:
        db.execute(members.update().values(role="Viewer"))
        db.commit()
    assert a.post("budgets", json={"value": 400}).status_code == 403
    assert a.get("audit").status_code == 403
    assert a.get("resources").is_success


def test_insights(guest):
    assert (
        "124.00" in guest.post("assistant", json={"message": "cost"}).json()["answer"]
    )
    assert guest.post("reports/resources/pdf").content.startswith(b"%PDF")
    assert "Simulated" in guest.post("reports/incidents/csv").text
    assert guest.get("overview").json()["servers"] == 2
    assert len(guest.get("reports").json()) == 2


def test_mail_workflow(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("LOCAL_MAILBOX", "1")
    monkeypatch.delenv("SMTP_HOST", raising=False)

    def token():
        return (tmp_path / "mailbox.local").read_text().strip().split("#")[-1]

    owner = client()
    invited = client()
    payload = dict(
        email="owner@example.org",
        password="test-only-password",
        name="Owner",
        workspace="Group",
    )
    assert owner.post("auth/register", json=payload).is_success
    t = token()
    assert owner.post("auth/token/verify", json={"token": t}).is_success
    assert owner.post("auth/token/verify", json={"token": t}).status_code == 400
    group = owner.get("me").json()["workspace"]["id"]
    assert invited.post(
        "auth/register", json={**payload, "email": "member@example.org"}
    ).is_success
    assert owner.post(
        "team", json={"email": "member@example.org", "role": "Viewer"}
    ).is_success
    assert invited.post("auth/token/invite", json={"token": token()}).is_success
    assert invited.post("workspaces/" + group + "/switch").is_success
    assert (
        invited.post(
            "designs", json={"name": "test", "items": [], "edges": []}
        ).status_code
        == 403
    )
    assert (
        invited.get("resources", headers={"x-workspace": "another"}).status_code == 409
    )
    assert owner.post("auth/forgot", json={"email": payload["email"]}).is_success
    assert owner.post(
        "auth/token/reset", json={"token": token(), "password": "new-test-password"}
    ).is_success
    assert owner.get("me").status_code == 401
    assert owner.post(
        "auth/login", json={**payload, "password": "new-test-password"}
    ).is_success
    assert owner.post("workspaces", json={"name": "AWS", "source": "aws"}).is_success
    assert owner.get("resources").json() == []
    assert (
        owner.post(
            "deployments",
            json=dict(
                repo="store", target="staging", branch="main", scenario="success"
            ),
        ).status_code
        == 403
    )


def test_transform_roundtrip(guest):
    d = {
        "name": "draft",
        "items": [
            dict(
                id="a",
                x=1,
                z=2,
                type="RDS",
                name="db",
                style={
                    "group": "test",
                    "rotation": 180,
                    "scale": 1.5,
                    "color": "#ffb547",
                },
            )
        ],
        "edges": [],
    }
    key = guest.post("designs", json=d).json()["id"]
    assert guest.get("versions/" + key).json() == {k: d[k] for k in ["items", "edges"]}


def test_no_external_demo(guest):
    assert guest.post("assistant/advice").status_code == 403
    assert guest.get("github").status_code == 403
    assert guest.post(
        "simulations", json={"target": "demo-2", "scenario": "High CPU", "percent": 50}
    ).json()["affected"] == ["demo-2"]


def test_extended_inventory(monkeypatch):
    from unittest.mock import MagicMock
    from app.cloud import discover

    monkeypatch.setenv("AWS_EXTENDED", "1")
    s = MagicMock()
    client = s.client.return_value
    client.can_paginate.return_value = False
    client.describe_db_instances.return_value = {
        "DBInstances": [
            {
                "DBInstanceArn": "db1",
                "DBInstanceIdentifier": "db",
                "DBInstanceStatus": "available",
                "PubliclyAccessible": True,
                "BackupRetentionPeriod": 0,
                "StorageEncrypted": False,
            }
        ]
    }
    client.list_functions.return_value = {
        "Functions": [
            {
                "FunctionArn": "arn",
                "FunctionName": "orders",
                "Environment": {"Variables": {"PRIVATE": "never-return"}},
            }
        ]
    }
    result = discover(s, "us-east-1", "000000000000")
    assert len(result[3]) == 3 and "never-return" not in str(result)


def test_release_rules(guest, monkeypatch):
    from app import devops
    from unittest.mock import MagicMock
    from types import SimpleNamespace
    import json

    mock = MagicMock()
    monkeypatch.setattr(devops.httpx, "post", mock)
    assert guest.post("github/dispatch", json={"confirm": "RUN"}).status_code == 403
    c = MagicMock()
    c.w = "w"
    c.space = SimpleNamespace(source="aws")
    c.user = SimpleNamespace(verified=True)
    monkeypatch.setenv(
        "GITHUB_RELEASES", json.dumps({"w": {"workflow": 12, "branch": "release"}})
    )
    monkeypatch.setenv("GITHUB_REPOSITORIES", json.dumps({"w": "sample/repo"}))
    monkeypatch.setenv("GITHUB_DISPATCH_TOKEN", "unit-test-only")
    with pytest.raises(HTTPException):
        devops.dispatch(devops.Confirm(confirm="RUN sample/repo 12 other"), c)
    assert not mock.called
    assert devops.dispatch(devops.Confirm(confirm="RUN sample/repo 12 release"), c)[
        "accepted"
    ]
    assert mock.call_args.kwargs["json"] == {"ref": "release"}
