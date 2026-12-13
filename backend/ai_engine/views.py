from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import permissions, status
import requests
from django.conf import settings
from django.shortcuts import get_object_or_404

from .models import AIEvent
from .predictors.course_placement import run_placement as _run_placement_import


class AIAdvisorView(APIView):
    """
    POST /api/ai/advisor/
    Proxies Claude API calls for the AI Advisor component.
    Keeps API key server-side for security.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        prompt = request.data.get('prompt')
        if not prompt:
            return Response({'error': 'prompt required'}, status=400)

        api_key = getattr(settings, 'ANTHROPIC_API_KEY', '')
        if not api_key:
            # AI service not configured — attempt lightweight demo handling for placement prompts
            # Try extracting KCSE/areas from the prompt JSON-like string
            import re
            kcse_grade = None
            kcse_points = None
            areas = None
            m = re.search(r'"kcse_mean_grade"\s*:\s*"([^"]+)"', prompt)
            if m: kcse_grade = m.group(1)
            m = re.search(r'"kcse_points"\s*:\s*(\d+)', prompt)
            if m: kcse_points = int(m.group(1))
            m = re.search(r'"areas_of_interest"\s*:\s*"([^"]+)"', prompt)
            if m: areas = m.group(1)
            if kcse_grade or kcse_points or areas:
                try:
                    ai = _run_placement_import(kcse_mean_grade=kcse_grade or '', kcse_points=kcse_points, areas_of_interest=areas or '')
                    text = f"Recommendation: {ai.get('programme_name')} ({ai.get('confidence')}%). Reason: {ai.get('reason')}"
                    return Response({'text': text})
                except Exception:
                    return Response({'error': 'AI demo unavailable'}, status=503)
            return Response({'error': 'AI service not configured'}, status=503)

        try:
            response = requests.post(
                'https://api.anthropic.com/v1/messages',
                headers={
                    'x-api-key': api_key,
                    'Content-Type': 'application/json',
                    'anthropic-version': '2023-06-01',
                },
                json={
                    'model': 'claude-3-5-sonnet-20241022',
                    'max_tokens': 1000,
                    'messages': [{'role': 'user', 'content': prompt}],
                },
                timeout=30
            )

            if response.status_code == 200:
                result = response.json()
                text = result.get('content', [{}])[0].get('text', '')
                return Response({'text': text})
            else:
                return Response({'error': f'AI service error: {response.status_code}'}, status=502)

        except requests.RequestException as e:
            return Response({'error': f'AI service unavailable: {str(e)}'}, status=503)


class TelemetryView(APIView):
    """POST /api/ai/telemetry/ — record lightweight telemetry events"""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        event_type = request.data.get('event_type')
        payload = request.data.get('payload', {})
        user = request.user if request.user and request.user.is_authenticated else None
        if not event_type:
            return Response({'error': 'event_type required'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            AIEvent.objects.create(event_type=event_type, user=user, payload=payload)
            return Response({'message': 'ok'})
        except Exception as e:
            return Response({'error': str(e)}, status=500)