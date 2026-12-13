from django.db import transaction
from django.db.models import Exists, OuterRef
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import Department
from employment.models import TimetableLesson
from employment.teaching_access import trainer_assignments
from programmes.hod_views import hod_department
from .models import Equipment, EquipmentFault, Workshop, WorkshopLessonLink


def visible_workshops(user):
    if user.role_name in ('PRINCIPAL', 'DEPUTY_PRINCIPAL'):
        return Workshop.objects.filter(department__is_active=True, is_shared=False)
    if user.role_name == 'HOD':
        return Workshop.objects.filter(department=hod_department(user), is_shared=False)
    if user.role_name == 'TRAINER':
        assignments = trainer_assignments(user).filter(
            schedule__class_group_id=OuterRef('lesson__class_group_id'), unit_id=OuterRef('lesson__unit_id'),
        )
        links = WorkshopLessonLink.objects.filter(
            workshop_id=OuterRef('pk'), lesson__timetable__published=True,
            lesson__trainer=user, lesson__timetable__department_id=user.department_id,
        ).filter(Exists(assignments))
        return Workshop.objects.filter(department_id=user.department_id, is_shared=False).filter(Exists(links))
    raise PermissionDenied('Workshop access is available to assigned staff and the Principal.')


def writable_workshop(user, pk):
    workshop = get_object_or_404(visible_workshops(user), pk=pk, is_active=True)
    if user.role_name not in ('HOD', 'TRAINER'):
        raise PermissionDenied('Only the HOD and assigned trainers can manage equipment.')
    return workshop


class SpaceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Workshop
        fields = ['id', 'name', 'code', 'workshop_type', 'capacity', 'location', 'description', 'is_active']
        read_only_fields = ['id']
        extra_kwargs = {'capacity': {'min_value': 1}}


class AssetSerializer(serializers.ModelSerializer):
    class Meta:
        model = Equipment
        fields = ['id', 'workshop', 'name', 'asset_number', 'condition', 'status']
        read_only_fields = ['id']
        extra_kwargs = {'workshop': {'required': True, 'allow_null': False}}

    def validate_workshop(self, value):
        return writable_workshop(self.context['request'].user, value.pk)


class SpaceListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(SpaceSerializer(visible_workshops(request.user), many=True).data)

    def post(self, request):
        department = hod_department(request.user)
        serializer = SpaceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(department=department, is_shared=False)
        return Response(serializer.data, status=201)


class SpaceDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        department = hod_department(request.user)
        space = get_object_or_404(Workshop, pk=pk, department=department, is_shared=False)
        serializer = SpaceSerializer(space, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class AssetListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        assets = Equipment.objects.filter(workshop__in=visible_workshops(request.user)).order_by('name', 'pk')
        return Response(AssetSerializer(assets, many=True).data)

    def post(self, request):
        serializer = AssetSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=201)


class AssetDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        asset = get_object_or_404(Equipment, pk=pk, workshop__in=visible_workshops(request.user))
        writable_workshop(request.user, asset.workshop_id)
        if 'workshop' in request.data and str(request.data['workshop']) != str(asset.workshop_id):
            raise ValidationError({'workshop': 'Moving equipment between spaces is not supported.'})
        serializer = AssetSerializer(asset, data=request.data, partial=True, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class FaultSerializer(serializers.ModelSerializer):
    reporter = serializers.CharField(source='reported_by.email', read_only=True)
    resolver = serializers.CharField(source='resolved_by.email', read_only=True, allow_null=True)

    class Meta:
        model = EquipmentFault
        fields = ['id', 'equipment', 'description', 'reporter', 'reported_at', 'resolution', 'resolver', 'resolved_at']
        read_only_fields = ['id', 'reporter', 'reported_at', 'resolution', 'resolver', 'resolved_at']
        extra_kwargs = {'description': {'max_length': 2000}}

    def validate_equipment(self, equipment):
        writable_workshop(self.context['request'].user, equipment.workshop_id)
        return equipment


class FaultListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        faults = EquipmentFault.objects.filter(equipment__workshop__in=visible_workshops(request.user)).select_related('reported_by', 'resolved_by').order_by('-reported_at')
        return Response(FaultSerializer(faults, many=True).data)

    def post(self, request):
        serializer = FaultSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save(reported_by=request.user)
        return Response(serializer.data, status=201)


class ResolveFaultView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):
        department = hod_department(request.user)
        fault = get_object_or_404(EquipmentFault.objects.select_for_update(), pk=pk, equipment__workshop__department=department, equipment__workshop__is_shared=False)
        if fault.resolved_at:
            raise ValidationError({'detail': 'This fault is already resolved.'})
        text = serializers.CharField(max_length=2000).run_validation(request.data.get('resolution'))
        fault.resolution = text
        fault.resolved_by = request.user
        fault.resolved_at = timezone.now()
        fault.save(update_fields=['resolution', 'resolved_by', 'resolved_at'])
        return Response(FaultSerializer(fault).data)


class LessonListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        spaces = visible_workshops(request.user)
        lessons = TimetableLesson.objects.filter(timetable__published=True)
        if request.user.role_name == 'HOD':
            lessons = lessons.filter(timetable__department=hod_department(request.user))
        else:
            lessons = lessons.filter(workshop_link__workshop__in=spaces)
        lessons = lessons.select_related(
            'timetable', 'class_group', 'unit', 'trainer', 'workshop_link',
        ).order_by('weekday', 'starts_at', 'pk')
        return Response([{
            'id': lesson.pk, 'class_code': lesson.class_group.code, 'unit': lesson.unit.unit_code,
            'trainer': lesson.trainer.get_full_name() or lesson.trainer.email,
            'weekday': lesson.weekday, 'start': str(lesson.starts_at), 'end': str(lesson.ends_at),
            'venue': lesson.venue, 'starts_on': str(lesson.timetable.starts_on),
            'ends_on': str(lesson.timetable.ends_on),
            'workshop': lesson.workshop_link.workshop_id if hasattr(lesson, 'workshop_link') else None,
        } for lesson in lessons])


class LinkLessonView(APIView):
    permission_classes = [IsAuthenticated]

    @transaction.atomic
    def post(self, request, pk):
        department = hod_department(request.user)
        Department.objects.select_for_update().get(pk=department.pk)
        lesson = get_object_or_404(TimetableLesson.objects.select_related('timetable'), pk=pk, timetable__department=department, timetable__published=True)
        workshop_id = serializers.IntegerField(min_value=1).run_validation(request.data.get('workshop'))
        workshop = get_object_or_404(Workshop, pk=workshop_id, department=department, is_shared=False, is_active=True)
        conflicts = list(WorkshopLessonLink.objects.filter(
            workshop=workshop, lesson__timetable__published=True,
            lesson__timetable__starts_on__lte=lesson.timetable.ends_on,
            lesson__timetable__ends_on__gte=lesson.timetable.starts_on,
            lesson__weekday=lesson.weekday, lesson__starts_at__lt=lesson.ends_at,
            lesson__ends_at__gt=lesson.starts_at,
        ).exclude(lesson=lesson).exclude(
            lesson__class_group=lesson.class_group, lesson__unit=lesson.unit,
            lesson__starts_at=lesson.starts_at, lesson__ends_at=lesson.ends_at,
        ).values_list('lesson_id', flat=True))
        confirmed = serializers.ListField(child=serializers.IntegerField(min_value=1), required=False).run_validation(request.data.get('confirmed_conflicts', []))
        if set(conflicts) - set(confirmed):
            return Response({'detail': 'Confirm each intentional overlap.', 'conflicts': conflicts}, status=400)
        WorkshopLessonLink.objects.update_or_create(lesson=lesson, defaults={'workshop': workshop, 'linked_by': request.user})
        return Response({'lesson': lesson.pk, 'workshop': workshop.pk})

    @transaction.atomic
    def delete(self, request, pk):
        department = hod_department(request.user)
        Department.objects.select_for_update().get(pk=department.pk)
        link = get_object_or_404(
            WorkshopLessonLink, lesson_id=pk, lesson__timetable__department=department,
            lesson__timetable__published=True,
        )
        link.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
