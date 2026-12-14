"""Smoke tests for core infrastructure endpoints."""
from unittest.mock import patch

import pytest
import redis
from django.db import DatabaseError
from rest_framework.test import APIClient


@pytest.mark.django_db
def test_health_check_returns_200_when_dependencies_are_healthy():
    client = APIClient()
    with patch("apps.core.views.redis.from_url") as mock_redis:
        mock_redis.return_value.ping.return_value = True
        response = client.get("/api/v1/health/")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "vyaparos-api",
        "checks": {
            "database": {"status": "ok"},
            "redis": {"status": "ok"},
        },
    }


@pytest.mark.django_db
def test_health_check_returns_503_when_redis_is_unreachable():
    client = APIClient()
    with patch("apps.core.views.redis.from_url") as mock_redis:
        mock_redis.return_value.ping.side_effect = redis.ConnectionError("Connection refused")
        response = client.get("/api/v1/health/")

    assert response.status_code == 503
    data = response.json()
    assert data["status"] == "degraded"
    assert data["checks"]["database"] == {"status": "ok"}
    assert data["checks"]["redis"]["status"] == "error"


def test_health_check_returns_503_when_database_fails():
    client = APIClient()
    with (
        patch("apps.core.views.connection.cursor", side_effect=DatabaseError("DB down")),
        patch("apps.core.views.redis.from_url") as mock_redis,
    ):
        mock_redis.return_value.ping.return_value = True
        response = client.get("/api/v1/health/")

    assert response.status_code == 503
    data = response.json()
    assert data["status"] == "degraded"
    assert data["checks"]["database"]["status"] == "error"
    assert data["checks"]["redis"] == {"status": "ok"}
