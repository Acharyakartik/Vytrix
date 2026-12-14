"""Tenant isolation and role-based access control (RBAC) enforcement."""
import uuid

from rest_framework import permissions
from rest_framework.exceptions import PermissionDenied, ValidationError

from .models import BusinessMember

TENANT_HEADER = "X-Business-ID"


def resolve_business_membership(user, raw_business_id) -> BusinessMember:
    """Verify the authenticated user holds an ACTIVE membership for raw_business_id."""
    if not raw_business_id:
        raise ValidationError({TENANT_HEADER: f"{TENANT_HEADER} header is required."})

    try:
        business_uuid = uuid.UUID(str(raw_business_id))
    except (ValueError, TypeError) as exc:
        raise ValidationError({TENANT_HEADER: "Invalid business UUID format."}) from exc

    membership = (
        BusinessMember.objects.select_related("business")
        .filter(
            business_id=business_uuid,
            user=user,
            status=BusinessMember.Status.ACTIVE,
            business__is_active=True,
        )
        .first()
    )
    if membership is None:
        raise PermissionDenied("You do not have active access to this business.")

    return membership


class IsBusinessMember(permissions.BasePermission):
    """Authenticate tenant context from X-Business-ID and attach request.business."""

    def has_permission(self, request, view) -> bool:
        if not request.user or not request.user.is_authenticated:
            return False

        raw_business_id = request.headers.get(TENANT_HEADER)
        membership = resolve_business_membership(request.user, raw_business_id)
        request.business = membership.business
        request.membership = membership
        return True


def require_business_roles(*allowed_roles: str) -> type[permissions.BasePermission]:
    """Return a DRF permission class requiring one of the given BusinessMember roles."""

    class RolePermission(permissions.BasePermission):
        message = "Your role in this business does not allow this action."

        def has_permission(self, request, view) -> bool:
            membership = getattr(request, "membership", None)
            if membership is None:
                return False
            return membership.role in allowed_roles

    return RolePermission
