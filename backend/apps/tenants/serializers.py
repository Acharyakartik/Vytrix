"""Serializers for Business management and team RBAC."""
from django.contrib.auth import get_user_model
from django.db import transaction
from rest_framework import serializers

from .models import Business, BusinessMember

User = get_user_model()


class BusinessSerializer(serializers.ModelSerializer):
    """Serialize a Business workspace along with the caller's role if provided."""

    role = serializers.SerializerMethodField()

    class Meta:
        model = Business
        fields = (
            "id",
            "name",
            "gstin",
            "phone",
            "address",
            "owner_id",
            "is_active",
            "created_at",
            "role",
        )
        read_only_fields = ("id", "owner_id", "is_active", "created_at", "role")

    def get_role(self, obj: Business) -> str | None:
        return self.context.get("role")


class BusinessCreateSerializer(serializers.Serializer):
    """Create a Business and register the creator as its OWNER atomically."""

    name = serializers.CharField(max_length=200)
    gstin = serializers.CharField(max_length=15, required=False, allow_blank=True, default="")
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True, default="")
    address = serializers.CharField(required=False, allow_blank=True, default="")

    def validate_name(self, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Business name cannot be empty.")
        return cleaned

    def validate_gstin(self, value: str) -> str:
        cleaned = value.strip().upper()
        if cleaned and len(cleaned) != 15:
            raise serializers.ValidationError("GSTIN must be 15 characters when provided.")
        return cleaned

    @transaction.atomic
    def create(self, validated_data: dict) -> Business:
        user = self.context["user"]
        business = Business.objects.create(
            owner=user,
            name=validated_data["name"],
            gstin=validated_data.get("gstin", ""),
            phone=validated_data.get("phone", ""),
            address=validated_data.get("address", ""),
        )
        BusinessMember.objects.create(
            business=business,
            user=user,
            role=BusinessMember.Role.OWNER,
            status=BusinessMember.Status.ACTIVE,
        )
        return business


class BusinessUpdateSerializer(serializers.ModelSerializer):
    """Update editable business profile fields."""

    class Meta:
        model = Business
        fields = ("name", "gstin", "phone", "address")

    def validate_gstin(self, value: str) -> str:
        cleaned = value.strip().upper()
        if cleaned and len(cleaned) != 15:
            raise serializers.ValidationError("GSTIN must be 15 characters when provided.")
        return cleaned


class BusinessMemberSerializer(serializers.ModelSerializer):
    """Expose member identity and role inside a Business."""

    email = serializers.EmailField(source="user.email", read_only=True)
    full_name = serializers.CharField(source="user.full_name", read_only=True)

    class Meta:
        model = BusinessMember
        fields = ("id", "user_id", "email", "full_name", "role", "status", "created_at")
        read_only_fields = fields


class InviteMemberSerializer(serializers.Serializer):
    """Add an existing registered user to a Business with a specific role."""

    email = serializers.EmailField()
    role = serializers.ChoiceField(choices=BusinessMember.Role.choices)

    def validate_email(self, value: str) -> str:
        normalized = value.strip().lower()
        try:
            user = User.objects.get(email=normalized, is_active=True)
        except User.DoesNotExist as exc:
            raise serializers.ValidationError(
                "No active user found with this email. Ask them to register first."
            ) from exc
        self.context["target_user"] = user
        return normalized

    def validate_role(self, value: str) -> str:
        actor_membership: BusinessMember = self.context["actor_membership"]
        if value == BusinessMember.Role.OWNER and actor_membership.role != BusinessMember.Role.OWNER:
            raise serializers.ValidationError("Only the business Owner can assign the Owner role.")
        return value

    def validate(self, attrs: dict) -> dict:
        business: Business = self.context["business"]
        target_user = self.context["target_user"]
        if BusinessMember.objects.filter(business=business, user=target_user).exists():
            raise serializers.ValidationError("This user is already a member of the business.")
        return attrs

    def create(self, validated_data: dict) -> BusinessMember:
        return BusinessMember.objects.create(
            business=self.context["business"],
            user=self.context["target_user"],
            role=validated_data["role"],
            status=BusinessMember.Status.ACTIVE,
        )
