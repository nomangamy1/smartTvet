from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from programmes.hod_views import hod_department
from .models import CampusEvent, Department

MANAGERS = ('PRINCIPAL', 'DEPUTY_PRINCIPAL', 'REGISTRAR')


class CampusEventSerializer(serializers.ModelSerializer):
    departments = serializers.PrimaryKeyRelatedField(
        many=True, queryset=Department.objects.filter(is_active=True), allow_empty=True,
    )
    department_names = serializers.SlugRelatedField(source='departments', many=True, read_only=True, slug_field='name')
    latitude = serializers.DecimalField(max_digits=9, decimal_places=6, min_value=-90, max_value=90, allow_null=True)
    longitude = serializers.DecimalField(max_digits=9, decimal_places=6, min_value=-180, max_value=180, allow_null=True)
    radius_metres = serializers.IntegerField(min_value=20, max_value=10000, allow_null=True)
    audience_all = serializers.BooleanField()
    can_manage = serializers.SerializerMethodField()

    class Meta:
        model = CampusEvent
        fields = ['id', 'title', 'description', 'venue', 'starts_at', 'ends_at', 'latitude',
                  'longitude', 'radius_metres', 'audience_all', 'departments', 'department_names', 'can_manage']

    def get_can_manage(self, event):
        user = self.context['request'].user
        return user.role_name in MANAGERS or (
            user.role_name == 'HOD' and event.managed_department_id == hod_department(user).pk
        )

    def validate(self, attrs):
        if attrs['ends_at'] <= attrs['starts_at'] or attrs['ends_at'] <= timezone.now():
            raise serializers.ValidationError('The event must end after it starts and in the future.')
        geo = [attrs.get(field) for field in ('latitude', 'longitude', 'radius_metres')]
        if any(value is None for value in geo) and any(value is not None for value in geo):
            raise serializers.ValidationError('Provide latitude, longitude and radius together, or leave all three empty.')
        departments = attrs['departments']
        if attrs['audience_all'] == bool(departments):
            raise serializers.ValidationError('Select either all students or one or more departments.')
        if len({department.pk for department in departments}) != len(departments):
            raise serializers.ValidationError({'departments': 'Select each department only once.'})
        user = self.context['request'].user
        if user.role_name == 'HOD':
            department = hod_department(user)
            if attrs['audience_all'] or len(departments) != 1 or departments[0].pk != department.pk:
                raise serializers.ValidationError({'departments': 'HODs can publish only to their own department.'})
        elif user.role_name not in MANAGERS:
            raise PermissionDenied('You cannot publish events.')
        return attrs


def event_scope(user):
    events = CampusEvent.objects.filter(is_cancelled=False, ends_at__gt=timezone.now()).prefetch_related('departments')
    if user.role_name in MANAGERS:
        return events
    if user.role_name == 'HOD':
        department = hod_department(user)
        return events.filter(Q(departments=department) | Q(audience_all=True)).distinct()
    if user.role_name == 'STUDENT':
        profile = getattr(user, 'student_profile', None)
        if not profile or profile.status != 'ACTIVE':
            raise PermissionDenied('An active student profile is required.')
        department_id = profile.programme.department.staff_department_id
        if department_id:
            return events.filter(Q(audience_all=True) | Q(departments__id=department_id)).distinct()
        return events.filter(audience_all=True)
    raise PermissionDenied('You cannot view campus events.')


class CampusEventListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(CampusEventSerializer(event_scope(request.user), many=True, context={'request': request}).data)

    @transaction.atomic
    def post(self, request):
        user = request.user
        if user.role_name not in (*MANAGERS, 'HOD'):
            raise PermissionDenied('You cannot publish events.')
        serializer = CampusEventSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        department = hod_department(user) if user.role_name == 'HOD' else None
        event = serializer.save(created_by=user, managed_department=department)
        return Response(CampusEventSerializer(event, context={'request': request}).data, status=201)


def managed_events(user):
    if user.role_name in MANAGERS:
        return CampusEvent.objects.filter(is_cancelled=False, ends_at__gt=timezone.now())
    if user.role_name == 'HOD':
        return CampusEvent.objects.filter(
            is_cancelled=False, ends_at__gt=timezone.now(), managed_department=hod_department(user),
        )
    raise PermissionDenied('You cannot manage events.')


class CampusEventDetailView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def put(self, request, pk):
        event = get_object_or_404(managed_events(request.user).select_for_update(), pk=pk)
        serializer = CampusEventSerializer(event, data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        departments = serializer.validated_data['departments']
        managed_department = event.managed_department
        if managed_department and (
            serializer.validated_data['audience_all']
            or len(departments) != 1 or departments[0].pk != managed_department.pk
        ):
            managed_department = None
        event = serializer.save(managed_department=managed_department)
        return Response(CampusEventSerializer(event, context={'request': request}).data)


class CampusEventDepartmentsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role_name == 'HOD':
            departments = [hod_department(request.user)]
        elif request.user.role_name in MANAGERS:
            departments = Department.objects.filter(is_active=True)
        else:
            raise PermissionDenied('You cannot publish events.')
        return Response([{'id': department.pk, 'name': department.name} for department in departments])


class CancelCampusEventView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):
        event = get_object_or_404(managed_events(request.user).select_for_update(), pk=pk)
        event.is_cancelled = True
        event.save(update_fields=['is_cancelled'])
        return Response({'message': 'Event cancelled.'})
