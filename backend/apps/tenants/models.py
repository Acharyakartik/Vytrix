"""Multi-tenant models: Business, BusinessMember (RBAC), and TenantOwnedModel base."""
import uuid

from django.conf import settings
from django.db import models


class Business(models.Model):
    """A single tenant workspace (shop, distributor, or SMB)."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=200)
    gstin = models.CharField(max_length=15, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    address = models.TextField(blank=True)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="owned_businesses",
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "businesses"
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class BusinessMember(models.Model):
    """Links a User to a Business with an explicit RBAC role."""

    class Role(models.TextChoices):
        OWNER = "OWNER", "Owner"
        ADMIN = "ADMIN", "Admin"
        MANAGER = "MANAGER", "Manager"
        ACCOUNTANT = "ACCOUNTANT", "Accountant"
        SALES = "SALES", "Sales Staff"
        INVENTORY = "INVENTORY", "Inventory Staff"

    class Status(models.TextChoices):
        ACTIVE = "ACTIVE", "Active"
        INVITED = "INVITED", "Invited"
        SUSPENDED = "SUSPENDED", "Suspended"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    business = models.ForeignKey(
        Business,
        on_delete=models.CASCADE,
        related_name="members",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="memberships",
    )
    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.SALES,
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "business_members"
        constraints = [
            models.UniqueConstraint(
                fields=["business", "user"],
                name="uniq_business_member",
            )
        ]
        indexes = [
            models.Index(fields=["user", "status"], name="idx_member_user_status"),
            models.Index(fields=["business", "status"], name="idx_member_biz_status"),
        ]

    def __str__(self) -> str:
        return f"{self.user_id} -> {self.business_id} ({self.role})"


class TenantQuerySet(models.QuerySet):
    """QuerySet helper enforcing explicit business scoping."""

    def for_business(self, business_or_id) -> "TenantQuerySet":
        business_id = getattr(business_or_id, "id", business_or_id)
        return self.filter(business_id=business_id)


class TenantManager(models.Manager):
    """Default manager providing tenant-scoped queries."""

    def get_queryset(self) -> TenantQuerySet:
        return TenantQuerySet(self.model, using=self._db)

    def for_business(self, business_or_id) -> TenantQuerySet:
        return self.get_queryset().for_business(business_or_id)


class TenantOwnedModel(models.Model):
    """Abstract base for all business-owned records (products, invoices, etc.)."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    business = models.ForeignKey(
        Business,
        on_delete=models.CASCADE,
        db_index=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = TenantManager()

    class Meta:
        abstract = True
