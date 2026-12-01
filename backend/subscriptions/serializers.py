from rest_framework import serializers

from .models import LANGUAGES


class SubscribeSerializer(serializers.Serializer):
    email = serializers.EmailField(max_length=254)
    language = serializers.ChoiceField(choices=[code for code, _ in LANGUAGES], default="hy")
    # Hidden in the form: people leave it empty, bots tend to fill it in.
    website = serializers.CharField(required=False, allow_blank=True, default="")

    def validate_email(self, value):
        return value.strip().lower()
