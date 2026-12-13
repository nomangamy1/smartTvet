from datetime import timedelta

from django.db.models import F, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from rest_framework import serializers, status, throttling
from rest_framework.permissions import IsAuthenticated
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import DailyAdvisorUsage, SavedConversation

RETENTION_DAYS = 90


class MessageSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=('user', 'assistant'))
    text = serializers.CharField(max_length=4000)


class SaveConversationSerializer(serializers.Serializer):
    context = serializers.ChoiceField(choices=('results', 'attendance', 'finance', 'workshop', 'enrolment', 'assessment'))
    messages = MessageSerializer(many=True, allow_empty=False, max_length=50)
    confirm_save = serializers.BooleanField()

    def validate_confirm_save(self, value):
        if not value:
            raise serializers.ValidationError('Confirm that you want to save this conversation.')
        return value


class InteractionThrottle(throttling.UserRateThrottle):
    rate = '60/min'
    scope = 'ai_interactions'


@method_decorator(never_cache, name='dispatch')
class ConversationListView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [InteractionThrottle]

    def get(self, request):
        cutoff = timezone.now() - timedelta(days=RETENTION_DAYS)
        conversations = SavedConversation.objects.filter(user=request.user, created_at__gt=cutoff)
        paginator = PageNumberPagination()
        paginator.page_size = 20
        page = paginator.paginate_queryset(conversations, request, view=self)
        return paginator.get_paginated_response([
            {'id': chat.pk, 'context': chat.context, 'messages': chat.messages, 'created_at': chat.created_at}
            for chat in page
        ])

    def post(self, request):
        serializer = SaveConversationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        chat = SavedConversation.objects.create(
            user=request.user,
            context=serializer.validated_data['context'],
            messages=serializer.validated_data['messages'],
        )
        return Response({'id': chat.pk, 'created_at': chat.created_at}, status=status.HTTP_201_CREATED)

    def delete(self, request):
        SavedConversation.objects.filter(user=request.user).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


@method_decorator(never_cache, name='dispatch')
class ConversationDetailView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [InteractionThrottle]

    def delete(self, request, pk):
        chat = get_object_or_404(SavedConversation, pk=pk, user=request.user)
        chat.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdvisorUsageView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [InteractionThrottle]

    def post(self, request):
        if request.data:
            return Response({'detail': 'No event payload is accepted.'}, status=400)
        usage, _ = DailyAdvisorUsage.objects.get_or_create(date=timezone.localdate())
        DailyAdvisorUsage.objects.filter(pk=usage.pk).update(history_views=F('history_views') + 1)
        return Response(status=status.HTTP_204_NO_CONTENT)

    def get(self, request):
        if request.user.role_name not in ('PRINCIPAL', 'DEPUTY_PRINCIPAL'):
            return Response({'detail': 'Permission denied.'}, status=403)
        cutoff = timezone.localdate() - timedelta(days=RETENTION_DAYS)
        total = DailyAdvisorUsage.objects.filter(date__gt=cutoff).aggregate(total=Sum('history_views'))['total']
        return Response({'history_views': total or 0, 'retention_days': RETENTION_DAYS})


class DisabledAdvisorView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        return Response(
            {'detail': 'The AI assistant is disabled pending privacy and provider approval.'},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
