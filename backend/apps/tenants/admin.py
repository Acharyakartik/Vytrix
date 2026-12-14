from django.contrib import admin

from .models import Business, BusinessMember


@admin.register(Business)
class BusinessAdmin(admin.ModelAdmin):
    list_display = ("name", "gstin", "owner", "is_active", "created_at")
    search_fields = ("name", "gstin", "owner__email")
    readonly_fields = ("id", "created_at", "updated_at")


@admin.register(BusinessMember)
class BusinessMemberAdmin(admin.ModelAdmin):
    list_display = ("business", "user", "role", "status", "created_at")
    list_filter = ("role", "status")
    search_fields = ("business__name", "user__email")
    readonly_fields = ("id", "created_at", "updated_at")
