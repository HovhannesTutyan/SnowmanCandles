from rest_framework import status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .models import Subscription
from .serializers import SubscribeSerializer


class SubscribeView(APIView):
    """Saves an email from the home page's newsletter form.

    The answer is the same whether the email is new or already on the list, so the form
    doesn't tell anyone which addresses are subscribed.
    """

    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "subscriptions"

    def post(self, request):
        serializer = SubscribeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if not data["website"]:  # a bot: pretend it worked, save nothing
            subscription, created = Subscription.objects.get_or_create(
                email=data["email"], defaults={"language": data["language"]}
            )
            if not created and not subscription.is_active:
                subscription.is_active = True  # subscribing again after unsubscribing
                subscription.language = data["language"]
                subscription.save()
        return Response({"subscribed": True}, status=status.HTTP_201_CREATED)
