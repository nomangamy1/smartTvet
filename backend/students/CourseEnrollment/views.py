from rest_framework import generics, status, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from django.shortcuts import get_object_or_404

from .models import StudentProfile
from .serializers import (
    StudentRegistrationSerializer,
    StudentProfileSerializer,
    StudentListSerializer,
)
from ai_engine.predictors.course_placement import run_placement


# ── Permissions ───────────────────────────────────────────────

class IsStudentOwnerOrStaff(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        if request.user.role and request.user.role.name in ['PRINCIPAL', 'REGISTRAR', 'HOD']:
            return True
        return obj.user == request.user


# ── AI Placement Endpoint ─────────────────────────────────────

class AIPlacementView(APIView):
    """
    POST /api/students/ai-placement/
    Called during registration Step 3 (after academic details entered).
    Returns recommended programme + confidence score.
    No auth required — it's part of self-registration flow.
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        kcse_grade = request.data.get('kcse_mean_grade', '')
        kcse_points = request.data.get('kcse_points')
        interests = request.data.get('areas_of_interest', '')

        if not kcse_grade and not kcse_points and not interests:
            return Response(
                {'error': 'Provide at least kcse_mean_grade or areas_of_interest.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        result = run_placement(
            kcse_mean_grade=kcse_grade,
            kcse_points=kcse_points,
            areas_of_interest=interests,
        )

        return Response(result, status=status.HTTP_200_OK)


# ── Self Registration ─────────────────────────────────────────

class StudentSelfRegisterView(APIView):
    permission_classes = [permissions.AllowAny]
    """
    POST /api/students/register/
    Full self-registration. Runs AI placement, creates all records atomically.
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = StudentRegistrationSerializer(data=request.data)

        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        # Run AI placement to store with profile
        ai_result = run_placement(
            kcse_mean_grade=request.data.get('kcse_mean_grade', ''),
            kcse_points=request.data.get('kcse_points'),
            areas_of_interest=request.data.get('areas_of_interest', ''),
        )

        # Pass AI result through serializer context
        profile = serializer.save_with_context(ai_result=ai_result)

        # Return admission number + AI result
        return Response({
            'message': 'Registration successful! Welcome to SmartTVET.',
            'admission_number': profile.admission_number,
            'full_name': profile.user.full_name,
            'enrolled_programme': profile.enrollments.first().programme.name,
            'ai_recommendation': {
                'programme': ai_result.get('programme_name'),
                'confidence': ai_result.get('confidence'),
                'reason': ai_result.get('reason'),
                'accepted': request.data.get('accept_ai_recommendation', False),
            }
        }, status=status.HTTP_201_CREATED)


# ── Student Profile ───────────────────────────────────────────

class StudentProfileView(generics.RetrieveUpdateAPIView):
    """
    GET/PATCH /api/students/me/
    Student views their own profile. Staff can view any.
    """
    serializer_class = StudentProfileSerializer
    permission_classes = [permissions.IsAuthenticated, IsStudentOwnerOrStaff]

    def get_object(self):
        return get_object_or_404(StudentProfile, user=self.request.user)


class StudentDetailView(generics.RetrieveAPIView):
    """
    GET /api/students/<admission_number>/
    Staff access to any student profile.
    """
    serializer_class = StudentProfileSerializer
    permission_classes = [permissions.IsAuthenticated]
    lookup_field = 'admission_number'

    def get_queryset(self):
        user = self.request.user
        if user.role and user.role.name in ['PRINCIPAL', 'REGISTRAR', 'HOD', 'TRAINER']:
            return StudentProfile.objects.all().select_related('user', 'ai_recommended_programme')
        return StudentProfile.objects.filter(user=user)


class StudentListView(generics.ListAPIView):
    """
    GET /api/students/
    Staff only — paginated list of all students.
    HOD/TRAINER see only students in their department's programmes.
    """
    serializer_class = StudentListSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if not (user.role and user.role.name in ['PRINCIPAL', 'REGISTRAR', 'HOD', 'TRAINER']):
            return StudentProfile.objects.none()

        qs = StudentProfile.objects.select_related('user').prefetch_related('enrollments__programme')

        # Department scoping for HOD/TRAINER
        if user.role.name in ['HOD', 'TRAINER'] and user.department:
            dept_progs = user.department.programmes.values_list('id', flat=True)
            qs = qs.filter(enrollments__programme_id__in=dept_progs).distinct()

        # Filtering
        status_filter = self.request.query_params.get('status')
        if status_filter:
            qs = qs.filter(status=status_filter)

        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(
                user__first_name__icontains=search
            ) | qs.filter(
                user__last_name__icontains=search
            ) | qs.filter(
                admission_number__icontains=search
            )

        return qs.order_by('-created_at')
class StudentApprovalView(APIView):
    """
    POST /api/students/approve/<pk>/
    Registrar flips student from PENDING to ADMITTED and assigns Admission Number.
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        if request.user.role.name not in ['REGISTRAR', 'PRINCIPAL']:
            return Response({'error': 'Unauthorized'}, status=403)

        from students.Profiling.models import StudentProfile
        profile = get_object_or_404(StudentProfile, pk=pk)
        
        # Trigger the logic added to the model
        profile.generate_and_assign_adm()
        
        profile.status = 'ADMITTED'
        profile.save()

        user = profile.user
        user.is_active = True
        user.save()

        return Response({
            'message': f'Student approved with Admission No: {profile.admission_number}',
            'status': profile.status
        })
