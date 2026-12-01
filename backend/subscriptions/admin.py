import csv

from django.contrib import admin
from django.http import HttpResponse
from django.utils import timezone

from .models import Subscription


@admin.register(Subscription)
class SubscriptionAdmin(admin.ModelAdmin):
    list_display = ["email", "language", "is_active", "created_at"]
    list_filter = ["is_active", "language", "created_at"]
    search_fields = ["email"]
    date_hierarchy = "created_at"
    readonly_fields = ["created_at", "updated_at"]
    fields = ["email", "language", "is_active", "created_at", "updated_at"]
    actions = ["download_csv", "unsubscribe", "resubscribe"]
    list_per_page = 50

    @admin.action(description="Download selected as a spreadsheet (CSV)")
    def download_csv(self, request, queryset):
        response = HttpResponse(content_type="text/csv; charset=utf-8")
        filename = f"subscriptions-{timezone.localdate():%Y-%m-%d}.csv"
        response["Content-Disposition"] = f'attachment; filename="{filename}"'
        response.write("﻿")  # so Excel reads Armenian and Russian letters correctly
        writer = csv.writer(response)
        writer.writerow(["Email", "Language", "Subscribed", "Subscribed on"])
        for subscription in queryset.order_by("created_at"):
            writer.writerow([
                subscription.email,
                subscription.get_language_display(),
                "yes" if subscription.is_active else "no",
                timezone.localtime(subscription.created_at).strftime("%Y-%m-%d %H:%M"),
            ])
        return response

    @admin.action(description="Unsubscribe selected")
    def unsubscribe(self, request, queryset):
        updated = queryset.update(is_active=False, updated_at=timezone.now())
        self.message_user(request, f"{updated} subscription(s) unsubscribed.")

    @admin.action(description="Subscribe selected again")
    def resubscribe(self, request, queryset):
        updated = queryset.update(is_active=True, updated_at=timezone.now())
        self.message_user(request, f"{updated} subscription(s) subscribed again.")
