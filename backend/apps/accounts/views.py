"""Authentication endpoints for registration, JWT login, refresh, and current user."""
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from apps.tenants.models import BusinessMember

from .serializers import LoginSerializer, RegisterSerializer, UserSerializer


def _issue_tokens_for_user(user) -> dict[str, str]:
    refresh = RefreshToken.for_user(user)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
    }


class RegisterView(APIView):
    """Create a new user account and return initial JWT tokens."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(
            {
                "user": UserSerializer(user).data,
                "tokens": _issue_tokens_for_user(user),
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    """Authenticate credentials and issue access + refresh JWT tokens."""

    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        return Response(
            {
                "user": UserSerializer(user).data,
                "tokens": _issue_tokens_for_user(user),
            },
            status=status.HTTP_200_OK,
        )


class MeView(APIView):
    """Return the authenticated user's profile and active business memberships."""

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
        businesses = [
            {
                "id": str(m.business.id),
                "name": m.business.name,
                "gstin": m.business.gstin,
                "role": m.role,
                "membership_id": str(m.id),
            }
            for m in memberships
        ]
        return Response(
            {
                "user": UserSerializer(request.user).data,
                "businesses": businesses,
            },
            status=status.HTTP_200_OK,
        )
