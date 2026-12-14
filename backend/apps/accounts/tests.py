"""Tests for custom User registration, JWT login, token refresh, and /auth/me/."""
import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

User = get_user_model()


@pytest.mark.django_db
def test_register_creates_user_with_uuid_and_returns_tokens():
    client = APIClient()
    response = client.post(
        "/api/v1/auth/register/",
        {
            "email": "Aarav@Shop.in",
            "full_name": "Aarav Sharma",
            "phone": "9876543210",
            "password": "StrongPassword123!",
        },
        format="json",
    )

    assert response.status_code == 201
    data = response.json()
    assert data["user"]["email"] == "aarav@shop.in"
    assert data["user"]["full_name"] == "Aarav Sharma"
    assert "access" in data["tokens"]
    assert "refresh" in data["tokens"]

    user = User.objects.get(email="aarav@shop.in")
    assert str(user.id) == data["user"]["id"]


@pytest.mark.django_db
def test_duplicate_email_registration_is_rejected():
    User.objects.create_user(email="owner@shop.in", password="StrongPassword123!", full_name="Owner")
    client = APIClient()
    response = client.post(
        "/api/v1/auth/register/",
        {
            "email": "OWNER@shop.in",
            "full_name": "Duplicate",
            "password": "StrongPassword123!",
        },
        format="json",
    )
    assert response.status_code == 400


@pytest.mark.django_db
def test_login_refresh_and_me_flow():
    User.objects.create_user(
        email="meera@vyapar.in",
        password="StrongPassword123!",
        full_name="Meera Patel",
    )
    client = APIClient()

    login_res = client.post(
        "/api/v1/auth/login/",
        {"email": "meera@vyapar.in", "password": "StrongPassword123!"},
        format="json",
    )
    assert login_res.status_code == 200
    tokens = login_res.json()["tokens"]

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
    me_res = client.get("/api/v1/auth/me/")
    assert me_res.status_code == 200
    assert me_res.json()["user"]["email"] == "meera@vyapar.in"
    assert me_res.json()["businesses"] == []

    refresh_res = client.post(
        "/api/v1/auth/refresh/",
        {"refresh": tokens["refresh"]},
        format="json",
    )
    assert refresh_res.status_code == 200
    assert "access" in refresh_res.json()
