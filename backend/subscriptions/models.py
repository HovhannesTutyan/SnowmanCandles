from django.db import models

LANGUAGES = [("hy", "Armenian"), ("en", "English"), ("ru", "Russian")]


class Subscription(models.Model):
    """An email address left in the "Be first to see new pieces" form on the home page."""

    email = models.EmailField(unique=True)
    language = models.CharField(
        max_length=2, choices=LANGUAGES, default="hy", help_text="The site language they used."
    )
    is_active = models.BooleanField(
        "subscribed", default=True, help_text="Untick when someone asks to stop receiving emails."
    )
    created_at = models.DateTimeField("subscribed on", auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "subscription"
        verbose_name_plural = "subscriptions"

    def __str__(self):
        return self.email

    def save(self, *args, **kwargs):
        self.email = self.email.strip().lower()
        super().save(*args, **kwargs)
