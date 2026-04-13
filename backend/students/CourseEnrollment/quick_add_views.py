from rest_framework.views import APIView
from rest_framework import permissions
from rest_framework.response import Response
from django.utils import timezone

def _role(user):
    return getattr(user.role, 'name', None)

ALLOWED_ROLES = ('REGISTRAR', 'PRINCIPAL', 'DEPUTY_PRINCIPAL', 'HOD')

class QuickAddStudentView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if _role(request.user) not in ALLOWED_ROLES:
            return Response({'error': 'Permission denied.'}, status=403)
        from students.Profiling.models import StudentProfile, Enrollment
        from programmes.models import Programme
        from accounts.models import User, Role
        data = request.data
        required = ['first_name','last_name','email','programme_id','intake_month','intake_year']
        missing  = [f for f in required if not data.get(f)]
        if missing:
            return Response({'error': f'Missing: {", ".join(missing)}'}, status=400)
        email = data.get('email','').lower().strip()
        if User.objects.filter(email=email).exists():
            return Response({'error': f'A user with email {email} already exists.'}, status=400)
        try:
            programme = Programme.objects.get(pk=data.get('programme_id'))
        except Programme.DoesNotExist:
            return Response({'error': 'Invalid programme.'}, status=400)
        # Scope check for HOD
        if _role(request.user) == 'HOD':
            if not request.user.department or programme not in request.user.department.programmes.all():
                return Response({'error': 'You can only add students to programmes in your department.'}, status=403)
        try:
            role_obj = Role.objects.get(name='STUDENT')
        except Exception:
            return Response({'error': 'STUDENT role not found.'}, status=500)
        password = data.get('password','SmartTVET@2024')
        user = User.objects.create_user(
            email=email, password=password,
            first_name=data.get('first_name','').strip(),
            last_name=data.get('last_name','').strip(),
            role=role_obj,
        )
        student = StudentProfile.objects.create(
            user=user, status='ACTIVE',
            date_of_birth=data.get('date_of_birth') or '2000-01-01',
            gender=data.get('gender','N'),
            phone_number=data.get('phone_number',''),
            county=data.get('county','Uasin Gishu'),
            national_id=data.get('national_id',''),
            nationality='Kenyan',
            kcse_mean_grade=data.get('kcse_mean_grade',''),
            kcse_year=data.get('kcse_year') or None,
            intake_month=data.get('intake_month',''),
            intake_year=int(data.get('intake_year', timezone.now().year)),
        )
        custom_adm = data.get('admission_number','').strip()
        if custom_adm:
            student.admission_number = custom_adm
            student.save(update_fields=['admission_number'])
        year = int(data.get('intake_year', timezone.now().year))
        academic_year = data.get('academic_year','') or f"{year}/{year+1}"
        Enrollment.objects.create(student=student, programme=programme, status='ENROLLED', academic_year=academic_year)
        return Response({
            'message': f'{user.get_full_name()} added successfully as an active student.',
            'student_id': student.id,
            'admission_number': student.admission_number,
            'email': email,
            'programme': programme.name,
            'status': 'ACTIVE',
            'default_password': password if not data.get('password') else None,
        }, status=201)


class BulkActivateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if _role(request.user) not in ALLOWED_ROLES:
            return Response({'error': 'Permission denied.'}, status=403)
        from students.Profiling.models import StudentProfile
        student_ids = request.data.get('student_ids',[])
        if not student_ids:
            return Response({'error': 'student_ids list is required.'}, status=400)
        students = StudentProfile.objects.filter(id__in=student_ids, status='PENDING').select_related('user')
        if not students.exists():
            return Response({'error': 'No PENDING students found with those IDs.'}, status=400)
        activated = []
        for student in students:
            student.documents.filter(status='PENDING').update(status='APPROVED', reviewed_at=timezone.now(), reviewed_by=request.user)
            student.status = 'ACTIVE'
            student.save(update_fields=['status'])
            activated.append({'id': student.id, 'name': student.user.get_full_name(), 'admission_number': student.admission_number})
        return Response({'message': f'Successfully activated {len(activated)} student(s).', 'activated': activated, 'count': len(activated)})


class StudentStatsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if _role(request.user) not in ALLOWED_ROLES:
            return Response({'error': 'Permission denied.'}, status=403)
        from students.Profiling.models import StudentProfile
        qs = StudentProfile.objects.all()
        return Response({
            'total':     qs.count(),
            'active':    qs.filter(status='ACTIVE').count(),
            'pending':   qs.filter(status='PENDING').count(),
            'graduated': qs.filter(status='GRADUATED').count(),
            'suspended': qs.filter(status='SUSPENDED').count(),
            'deferred':  qs.filter(status='DEFERRED').count(),
        })
