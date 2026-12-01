from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import TestCase, override_settings

from .models import Subscription

URL = "/api/subscribe/"


class SubscribeApiTests(TestCase):
    def setUp(self):
        cache.clear()  # the hourly limit is counted in the cache

    def post(self, **data):
        return self.client.post(URL, data, content_type="application/json")

    def test_saves_the_email_and_language(self):
        response = self.post(email="  Anna@Example.COM ", language="ru")
        self.assertEqual(response.status_code, 201)
        subscription = Subscription.objects.get()
        self.assertEqual(subscription.email, "anna@example.com")
        self.assertEqual(subscription.language, "ru")
        self.assertTrue(subscription.is_active)

    def test_invalid_email_is_refused(self):
        for email in ["", "anna", "anna@", "anna@example", "a b@example.com"]:
            with self.subTest(email=email):
                response = self.post(email=email, language="hy")
                self.assertEqual(response.status_code, 400)
                self.assertIn("email", response.json())
        self.assertFalse(Subscription.objects.exists())

    def test_same_email_twice_is_saved_once_with_the_same_answer(self):
        first = self.post(email="anna@example.com", language="hy")
        second = self.post(email="ANNA@example.com", language="en")
        self.assertEqual(first.json(), second.json())
        self.assertEqual(Subscription.objects.count(), 1)
        self.assertEqual(Subscription.objects.get().language, "hy")  # kept from the first time

    def test_subscribing_again_after_unsubscribing(self):
        Subscription.objects.create(email="anna@example.com", language="hy", is_active=False)
        self.post(email="anna@example.com", language="ru")
        subscription = Subscription.objects.get()
        self.assertTrue(subscription.is_active)
        self.assertEqual(subscription.language, "ru")

    def test_bots_filling_the_hidden_field_are_ignored(self):
        response = self.post(email="bot@example.com", language="en", website="http://spam")
        self.assertEqual(response.status_code, 201)  # looks the same to the bot
        self.assertFalse(Subscription.objects.exists())

    def test_language_defaults_to_armenian(self):
        self.post(email="anna@example.com")
        self.assertEqual(Subscription.objects.get().language, "hy")

    @override_settings(
        REST_FRAMEWORK={
            "DEFAULT_THROTTLE_RATES": {"orders": "20/hour", "subscriptions": "2/hour"},
        }
    )
    def test_too_many_tries_are_limited(self):
        from rest_framework.settings import api_settings
        from rest_framework.throttling import ScopedRateThrottle

        ScopedRateThrottle.THROTTLE_RATES = api_settings.DEFAULT_THROTTLE_RATES
        try:
            codes = [self.post(email=f"user{i}@example.com").status_code for i in range(3)]
        finally:
            api_settings.reload()
            ScopedRateThrottle.THROTTLE_RATES = api_settings.DEFAULT_THROTTLE_RATES
        self.assertEqual(codes, [201, 201, 429])


class SubscriptionAdminTests(TestCase):
    def setUp(self):
        user = get_user_model().objects.create_superuser("admin", "admin@example.com", "pass")
        self.client.force_login(user)
        self.anna = Subscription.objects.create(email="anna@example.com", language="hy")
        self.ivan = Subscription.objects.create(email="ivan@example.com", language="ru")

    def test_list_page(self):
        html = self.client.get("/admin/subscriptions/subscription/").content.decode()
        self.assertIn("anna@example.com", html)
        self.assertIn("ivan@example.com", html)

    def action(self, name, *objects):
        return self.client.post(
            "/admin/subscriptions/subscription/",
            {"action": name, "_selected_action": [obj.pk for obj in objects]},
        )

    def test_download_csv(self):
        response = self.action("download_csv", self.anna, self.ivan)
        self.assertEqual(response["Content-Type"], "text/csv; charset=utf-8")
        self.assertIn("attachment;", response["Content-Disposition"])
        text = response.content.decode("utf-8-sig")
        self.assertIn("Email,Language,Subscribed,Subscribed on", text)
        self.assertIn("anna@example.com,Armenian,yes,", text)
        self.assertIn("ivan@example.com,Russian,yes,", text)

    def test_unsubscribe_and_subscribe_again(self):
        self.action("unsubscribe", self.anna)
        self.anna.refresh_from_db()
        self.assertFalse(self.anna.is_active)
        self.action("resubscribe", self.anna)
        self.anna.refresh_from_db()
        self.assertTrue(self.anna.is_active)
