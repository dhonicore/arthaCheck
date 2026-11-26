"""M9 data-schema and Supabase guardrail tests. No live database is assumed."""

from __future__ import annotations

from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.schemas.data import BenchmarkInput, SnapshotInput
from app.services import data_store
from app.services.data_store import DataStoreUnavailable

client = TestClient(create_app())


def test_status_reports_missing_config_without_inventing_storage() -> None:
    response = client.get("/api/data/status")
    assert response.status_code == 200
    body = response.json()
    assert body["raw_uploads_stored"] is False
    assert set(body["tables"]) == {"benchmark_anonymous", "scheme_rule", "session_snapshot"}


def test_four_hardcoded_scheme_rules_are_sourced() -> None:
    response = client.get("/api/data/schemes")
    assert response.status_code == 200
    rules = response.json()
    assert [rule["id"] for rule in rules] == ["pm_mudra", "pmegp", "pm_svanidhi", "pmay_u2"]
    assert all(rule["official_url"].startswith("https://") for rule in rules)
    assert all(rule["source_checked_on"] == "2026-11-25" for rule in rules)


def test_unconfigured_writes_fail_honestly(monkeypatch: pytest.MonkeyPatch) -> None:
    # A developer may have Supabase credentials in .env; this test must still
    # exercise the unconfigured path without touching the live project.
    monkeypatch.setattr(data_store, "supabase_configured", lambda: False)
    benchmark = BenchmarkInput(
        principal_bucket="1l_5l", emi_bucket="5k_10k", tenure_bucket="12_24",
        apr_band="18_25", foir_band="safe", surplus_band="positive",
    )
    with pytest.raises(DataStoreUnavailable):
        data_store.insert_benchmark(benchmark)
    assert client.post("/api/data/benchmarks", json=benchmark.model_dump()).status_code == 503
    assert client.delete("/api/data/snapshots/expired").status_code == 503


def test_snapshot_rejects_raw_upload_keys_before_any_write() -> None:
    bad = SnapshotInput(schema_version="m8-audit-1.0", payload={"raw_upload": "bytes"})
    with pytest.raises(ValueError):
        data_store.create_snapshot(bad)
    assert client.post("/api/data/snapshots", json=bad.model_dump()).status_code == 400

    nested = SnapshotInput(
        schema_version="m8-audit-1.0",
        payload={"fields": {"principal": {"value": 100000, "source": {"quote": "sample"}}}},
    )
    assert data_store.is_sanitized_payload(nested.payload) is True


def test_configured_client_writes_only_approved_shapes(monkeypatch: pytest.MonkeyPatch) -> None:
    class FakeResult:
        data: list[dict] = []

    class FakeTable:
        def __init__(self, name: str) -> None:
            self.name = name

        def insert(self, row: dict) -> "FakeTable":
            FakeResult.data = [
                {
                    **row,
                    "id": "00000000-0000-0000-0000-000000000001",
                    "created_at": datetime.now(timezone.utc).isoformat(),
                    "expires_at": row.get("expires_at", datetime.now(timezone.utc).isoformat()),
                }
            ]
            return self

        def execute(self) -> FakeResult:
            return FakeResult()

    class FakeClient:
        def table(self, name: str) -> FakeTable:
            return FakeTable(name)

        def rpc(self, _name: str) -> object:
            class RpcResult:
                data = 0

                def execute(self) -> "RpcResult":
                    return self

            return RpcResult()

    monkeypatch.setattr(data_store, "supabase_configured", lambda: True)
    monkeypatch.setattr("app.db.supabase.get_supabase_client", lambda: FakeClient())

    benchmark = BenchmarkInput(
        principal_bucket="1l_5l", emi_bucket="5k_10k", tenure_bucket="12_24",
        apr_band="18_25", foir_band="safe", surplus_band="positive",
    )
    created = data_store.insert_benchmark(benchmark)
    assert created.id
    snapshot = data_store.create_snapshot(
        SnapshotInput(schema_version="m8-audit-1.0", payload={"fields": {"principal": {"value": 100000}}})
    )
    assert snapshot.id
    assert data_store.delete_expired_snapshots() == 0
