from fastapi.testclient import TestClient

from app.main import create_app

client = TestClient(create_app())


def test_health_endpoints_return_validated_schema() -> None:
    for path in ("/health", "/api/health"):
        response = client.get(path)
        assert response.status_code == 200
        body = response.json()
        assert body["status"] == "ok"
        assert body["service"] == "arthacheck-api"
        assert body["version"] == "0.1.0"
        assert "time" in body


def test_unknown_route_is_not_found() -> None:
    assert client.get("/api/does-not-exist").status_code == 404
