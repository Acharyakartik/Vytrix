"""Business workspace, membership, and tenant-context endpoints."""
from rest_framework import permissions, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import BusinessMember
from .permissions import IsBusinessMember, resolve_business_membership
from .serializers import (
    BusinessCreateSerializer,
    BusinessMemberSerializer,
    BusinessSerializer,
    BusinessUpdateSerializer,
    InviteMemberSerializer,
)

ADMIN_ROLES = {BusinessMember.Role.OWNER, BusinessMember.Role.ADMIN}


class BusinessListCreateView(APIView):
    """List businesses the user belongs to, or create a new business workspace."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        memberships = (
            BusinessMember.objects.filter(
                user=request.user,
                status=BusinessMember.Status.ACTIVE,
                business__is_active=True,
            )
            .select_related("business")
            .order_by("business__name")
        )
        data = [
            BusinessSerializer(m.business, context={"role": m.role}).data
            for m in memberships
        ]
        return Response(data, status=status.HTTP_200_OK)

    def post(self, request):
        serializer = BusinessCreateSerializer(
            data=request.data,
            context={"user": request.user},
        )
        serializer.is_valid(raise_exception=True)
        business = serializer.save()
        return Response(
            BusinessSerializer(business, context={"role": BusinessMember.Role.OWNER}).data,
            status=status.HTTP_201_CREATED,
        )


class BusinessDetailView(APIView):
    """Retrieve or update a specific Business after verifying tenant membership."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, business_id):
        membership = resolve_business_membership(request.user, business_id)
        return Response(
            BusinessSerializer(membership.business, context={"role": membership.role}).data,
            status=status.HTTP_200_OK,
        )

    def patch(self, request, business_id):
        membership = resolve_business_membership(request.user, business_id)
        if membership.role not in ADMIN_ROLES:
            raise PermissionDenied("Only Owner or Admin can update business details.")

        serializer = BusinessUpdateSerializer(
            membership.business,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        business = serializer.save()
        return Response(
            BusinessSerializer(business, context={"role": membership.role}).data,
            status=status.HTTP_200_OK,
        )


class BusinessMemberListView(APIView):
    """List active and invited members of a Business."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, business_id):
        membership = resolve_business_membership(request.user, business_id)
        members = (
            BusinessMember.objects.filter(business=membership.business)
            .select_related("user")
            .order_by("created_at")
        )
        return Response(
            BusinessMemberSerializer(members, many=True).data,
            status=status.HTTP_200_OK,
        )


class BusinessMemberInviteView(APIView):
    """Add a registered user to a Business with a specified role."""

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, business_id):
        membership = resolve_business_membership(request.user, business_id)
        if membership.role not in ADMIN_ROLES:
            raise PermissionDenied("Only Owner or Admin can invite team members.")

        serializer = InviteMemberSerializer(
            data=request.data,
            context={
                "business": membership.business,
                "actor_membership": membership,
            },
        )
        serializer.is_valid(raise_exception=True)
        new_member = serializer.save()
        return Response(
            BusinessMemberSerializer(new_member).data,
            status=status.HTTP_201_CREATED,
        )


class TenantContextView(APIView):
    """Verify and return the active tenant resolved from the X-Business-ID header."""

    permission_classes = [permissions.IsAuthenticated, IsBusinessMember]

    def get(self, request):
        return Response(
            {
                "business": BusinessSerializer(
                    request.business,
                    context={"role": request.membership.role},
                ).data,
                "role": request.membership.role,
                "can_manage_team": request.membership.role in ADMIN_ROLES,
            },
            status=status.HTTP_200_OK,
        )
