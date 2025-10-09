"""Tests for the FastAPI fatigue endpoints."""
import pytest

httpx = pytest.importorskip("httpx")
from fastapi.testclient import TestClient

from backend.app.main import app

client = TestClient(app)


def test_health_endpoint_reports_ok() -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_fatigue_endpoint_returns_cycles() -> None:
    payload = {
        "ultimate_tensile_strength": 900e6,
        "reduction_of_area": 0.45,
        "elastic_modulus": 210e9,
        "strain_amplitude": 0.002,
        "mean_stress": 50e6,
    }

    response = client.post("/api/v1/fatigue", json=payload)

    assert response.status_code == 200
    body = response.json()

    assert body["sigma_f_prime"] > payload["ultimate_tensile_strength"]
    assert body["epsilon_f_prime"] > 0
    assert body["b"] == -0.09
    assert body["c"] == -0.56
    assert body["cycles_to_failure"] is not None
    assert body["cycles_to_failure"] > 0
    assert body["note"].lower().startswith("solved")
