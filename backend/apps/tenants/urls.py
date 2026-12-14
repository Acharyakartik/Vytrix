from django.urls import path

from .views import (
    BusinessDetailView,
    BusinessListCreateView,
    BusinessMemberInviteView,
    BusinessMemberListView,
    TenantContextView,
)

urlpatterns = [
    path("", BusinessListCreateView.as_view(), name="business-list-create"),
    path("current/", TenantContextView.as_view(), name="business-current-context"),
    path("<uuid:business_id>/", BusinessDetailView.as_view(), name="business-detail"),
    path("<uuid:business_id>/members/", BusinessMemberListView.as_view(), name="business-members"),
    path(
        "<uuid:business_id>/members/invite/",
        BusinessMemberInviteView.as_view(),
        name="business-member-invite",
    ),
]
