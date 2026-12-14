"""Core infrastructure endpoints (health & readiness checks)."""
import logging

import redis
from django.conf import settings
from django.db import DatabaseError, connection
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

logger = logging.getLogger(__name__)


class HealthCheckView(APIView):
    """Report liveness and connectivity to PostgreSQL and Redis."""

    authentication_classes = []
    permission_classes = []

    def get(self, request):
        checks = {
            "database": self._check_database(),
            "redis": self._check_redis(),
        }
        all_healthy = all(check["status"] == "ok" for check in checks.values())
        http_status = (
            status.HTTP_200_OK if all_healthy else status.HTTP_503_SERVICE_UNAVAILABLE
        )
        return Response(
            {
                "status": "ok" if all_healthy else "degraded",
                "service": "vyaparos-api",
                "checks": checks,
            },
            status=http_status,
        )

    def _check_database(self) -> dict[str, str]:
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                cursor.fetchone()
            return {"status": "ok"}
        except DatabaseError as exc:
            logger.warning("Database health check failed: %s", exc)
            return {"status": "error", "detail": str(exc)}

    def _check_redis(self) -> dict[str, str]:
        try:
            client = redis.from_url(settings.REDIS_URL, socket_connect_timeout=2)
            client.ping()
            return {"status": "ok"}
        except redis.RedisError as exc:
            logger.warning("Redis health check failed: %s", exc)
            return {"status": "error", "detail": str(exc)}
