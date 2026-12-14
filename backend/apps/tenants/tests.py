"""Security and functional tests for multi-tenant isolation and RBAC."""
import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from apps.tenants.models import Business, BusinessMember

User = get_user_model()


def _auth_client_for(user) -> APIClient:
    client = APIClient()
    res = client.post(
        "/api/v1/auth/login/",
        {"email": user.email, "password": "StrongPassword123!"},
        format="json",
    )
    assert res.status_code == 200
    token = res.json()["tokens"]["access"]
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    return client


@pytest.mark.django_db
def test_create_business_sets_creator_as_owner_and_lists_in_me():
    owner = User.objects.create_user(
        email="owner@alpha.in",
        password="StrongPassword123!",
        full_name="Alpha Owner",
    )
    client = _auth_client_for(owner)

    create_res = client.post(
        "/api/v1/businesses/",
        {
            "name": "Alpha Traders",
            "gstin": "27abcde1234f1z5",
            "phone": "9988776655",
            "address": "Pune, MH",
        },
        format="json",
    )
    assert create_res.status_code == 201
    biz_data = create_res.json()
    assert biz_data["name"] == "Alpha Traders"
    assert biz_data["gstin"] == "27ABCDE1234F1Z5"
    assert biz_data["role"] == BusinessMember.Role.OWNER

    me_res = client.get("/api/v1/auth/me/")
    assert me_res.status_code == 200
    assert len(me_res.json()["businesses"]) == 1
    assert me_res.json()["businesses"][0]["id"] == biz_data["id"]


@pytest.mark.django_db
def test_cross_tenant_isolation_blocks_access_to_other_business_by_uuid():
    owner_a = User.objects.create_user(
        email="ownera@shop.in", password="StrongPassword123!", full_name="Owner A"
    )
    owner_b = User.objects.create_user(
        email="ownerb@shop.in", password="StrongPassword123!", full_name="Owner B"
    )
    biz_b = Business.objects.create(name="Beta Store", owner=owner_b)
    BusinessMember.objects.create(
        business=biz_b,
        user=owner_b,
        role=BusinessMember.Role.OWNER,
        status=BusinessMember.Status.ACTIVE,
    )

    client_a = _auth_client_for(owner_a)

    # User A cannot list Business B
    list_res = client_a.get("/api/v1/businesses/")
    assert list_res.status_code == 200
    assert list_res.json() == []

    # User A cannot read, update, list members, or invite on Business B using its UUID
    assert client_a.get(f"/api/v1/businesses/{biz_b.id}/").status_code == 403
    assert (
        client_a.patch(
            f"/api/v1/businesses/{biz_b.id}/", {"name": "Hacked"}, format="json"
        ).status_code
        == 403
    )
    assert client_a.get(f"/api/v1/businesses/{biz_b.id}/members/").status_code == 403
    assert (
        client_a.post(
            f"/api/v1/businesses/{biz_b.id}/members/invite/",
            {"email": owner_a.email, "role": "ADMIN"},
            format="json",
        ).status_code
        == 403
    )

    # User A cannot spoof X-Business-ID header to get Business B's tenant context
    ctx_res = client_a.get(
        "/api/v1/businesses/current/",
        HTTP_X_BUSINESS_ID=str(biz_b.id),
    )
    assert ctx_res.status_code == 403


@pytest.mark.django_db
def test_x_business_id_header_validation_and_resolution():
    owner = User.objects.create_user(
        email="hdr@shop.in", password="StrongPassword123!", full_name="Header Owner"
    )
    biz = Business.objects.create(name="Header Shop", owner=owner)
    BusinessMember.objects.create(
        business=biz,
        user=owner,
        role=BusinessMember.Role.OWNER,
        status=BusinessMember.Status.ACTIVE,
    )
    client = _auth_client_for(owner)

    missing_res = client.get("/api/v1/businesses/current/")
    assert missing_res.status_code == 400

    bad_uuid_res = client.get("/api/v1/businesses/current/", HTTP_X_BUSINESS_ID="not-a-uuid")
    assert bad_uuid_res.status_code == 400

    ok_res = client.get("/api/v1/businesses/current/", HTTP_X_BUSINESS_ID=str(biz.id))
    assert ok_res.status_code == 200
    assert ok_res.json()["business"]["id"] == str(biz.id)
    assert ok_res.json()["role"] == BusinessMember.Role.OWNER
    assert ok_res.json()["can_manage_team"] is True


@pytest.mark.django_db
def test_rbac_blocks_sales_staff_from_admin_actions_and_allows_owner_invite():
    owner = User.objects.create_user(
        email="boss@store.in", password="StrongPassword123!", full_name="Boss"
    )
    staff = User.objects.create_user(
        email="sales@store.in", password="StrongPassword123!", full_name="Sales Rep"
    )
    biz = Business.objects.create(name="Store One", owner=owner)
    BusinessMember.objects.create(
        business=biz, user=owner, role=BusinessMember.Role.OWNER, status=BusinessMember.Status.ACTIVE
    )

    owner_client = _auth_client_for(owner)
    invite_res = owner_client.post(
        f"/api/v1/businesses/{biz.id}/members/invite/",
        {"email": staff.email, "role": BusinessMember.Role.SALES},
        format="json",
    )
    assert invite_res.status_code == 201
    assert invite_res.json()["role"] == BusinessMember.Role.SALES

    staff_client = _auth_client_for(staff)

    # Sales staff can view business and tenant context
    assert staff_client.get(f"/api/v1/businesses/{biz.id}/").status_code == 200
    ctx_res = staff_client.get("/api/v1/businesses/current/", HTTP_X_BUSINESS_ID=str(biz.id))
    assert ctx_res.status_code == 200
    assert ctx_res.json()["can_manage_team"] is False

    # Sales staff cannot edit business settings or invite others
    assert (
        staff_client.patch(
            f"/api/v1/businesses/{biz.id}/", {"name": "Renamed"}, format="json"
        ).status_code
        == 403
    )
    assert (
        staff_client.post(
            f"/api/v1/businesses/{biz.id}/members/invite/",
            {"email": owner.email, "role": "ADMIN"},
            format="json",
        ).status_code
        == 403
    )
