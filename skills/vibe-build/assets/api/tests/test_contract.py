from fastapi.testclient import TestClient
from main import app


def test_closed_by_default(monkeypatch):
    monkeypatch.delenv("BOT_TOKEN", raising=False)
    c = TestClient(app)
    body = {"init_data": "not-a-signed-launch"}
    assert c.post("/api/telegram/viewer", json=body).status_code == 503
    monkeypatch.setenv("BOT_TOKEN", "test-token")
    assert c.post("/api/telegram/viewer", json=body).status_code == 401
    assert app.openapi()["paths"]["/api/items"]["get"]["operationId"] == "catalog"
