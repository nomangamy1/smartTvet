from rest_framework.views import APIView
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework import permissions, status
from rest_framework.response import Response
from django.utils import timezone
from django.shortcuts import get_object_or_404

REQUIRED_DOCS = ['KCSE_CERT', 'BIRTH_CERT', 'NATIONAL_ID', 'APPLICATION_LETTER', 'PASSPORT_PHOTO']

def _role(user):
    return getattr(user.role, 'name', None)

def _check_docs_complete(student):
    uploaded = set(student.documents.values_list('document_type', flat=True))
    missing  = [d for d in REQUIRED_DOCS if d not in uploaded]
    return {'complete': len(missing) == 0, 'missing': missing}

def _serialize_doc(doc):
    return {
        'id':            doc.id,
        'document_type': doc.document_type,
        'document_label':doc.get_document_type_display(),
        'file_url':      doc.file.url if doc.file else None,
        'file_name':     doc.file_name,
        'file_size':     doc.file_size,
        'is_image':      doc.is_image,
        'status':        doc.status,
        'rejection_reason': doc.rejection_reason,
        'uploaded_at':   doc.uploaded_at.isoformat(),
    }

def _serialize_student(student, include_docs=False):
    enrollment = student.enrollments.select_related('programme').first()
    data = {
        'id':               student.id,
        'admission_number': student.admission_number,
        'status':           student.status,
        'full_name':        student.user.get_full_name(),
        'email':            student.user.email,
        'phone':            student.phone_number,
        'gender':           student.gender,
        'date_of_birth':    str(student.date_of_birth) if student.date_of_birth else None,
        'county':           student.county,
        'national_id':      student.national_id,
        'kcse_mean_grade':  student.kcse_mean_grade,
        'kcse_year':        student.kcse_year,
        'intake_month':     student.intake_month,
        'intake_year':      student.intake_year,
        'programme':        enrollment.programme.name if enrollment else None,
        'programme_code':   enrollment.programme.code if enrollment else None,
        'programme_id':     enrollment.programme.id if enrollment else None,
        'created_at':       student.created_at.isoformat(),
    }
    if include_docs:
        data['documents']        = [_serialize_doc(d) for d in student.documents.all()]
        data['documents_complete'] = _check_docs_complete(student)
    return data


class FullRegistrationView(APIView):
    permission_classes = [permissions.AllowAny]
    parser_classes     = [MultiPartParser, FormParser, JSONParser]

    def post(self, request):
        from students.Profiling.models import StudentProfile, Enrollment
        from students.CourseEnrollment.document_models import StudentDocument
        from programmes.models import Programme
        from accounts.models import User

        data = request.data
        required = ['email','password','first_name','last_name','date_of_birth','gender','phone_number','county','programme_id']
        missing  = [f for f in required if not data.get(f)]
        if missing:
            return Response({'error': f'Missing required fields: {", ".join(missing)}'}, status=400)

        email = data.get('email','').lower().strip()
        if User.objects.filter(email=email).exists():
            return Response({'error': 'An account with this email already exists.'}, status=400)

        try:
            programme = Programme.objects.get(pk=data.get('programme_id'))
        except Programme.DoesNotExist:
            return Response({'error': 'Invalid programme selected.'}, status=400)

        try:
            from accounts.models import Role
            role_obj = Role.objects.get(name='STUDENT')
        except Exception:
            return Response({'error': 'STUDENT role not found. Run create_roles first.'}, status=500)

        user = User.objects.create_user(
            email      = email,
            password   = data.get('password'),
            first_name = data.get('first_name','').strip(),
            last_name  = data.get('last_name','').strip(),
            role       = role_obj,
        )

        student = StudentProfile.objects.create(
            user                  = user,
            status                = 'PENDING',
            date_of_birth         = data.get('date_of_birth'),
            gender                = data.get('gender',''),
            phone_number          = data.get('phone_number',''),
            alternative_phone     = data.get('alternative_phone',''),
            county                = data.get('county',''),
            sub_county            = data.get('sub_county',''),
            national_id           = data.get('national_id',''),
            birth_certificate_no  = data.get('birth_certificate_no',''),
            nationality           = data.get('nationality','Kenyan'),
            religion              = data.get('religion',''),
            marital_status        = data.get('marital_status','S'),
            kcse_index_number     = data.get('kcse_index_number',''),
            kcse_year             = data.get('kcse_year') or None,
            kcse_mean_grade       = data.get('kcse_mean_grade',''),
            kcse_points           = data.get('kcse_points') or None,
            previous_institution  = data.get('previous_institution',''),
            areas_of_interest     = data.get('areas_of_interest',''),
            intake_month          = data.get('intake_month',''),
            intake_year           = data.get('intake_year') or timezone.now().year,
        )

        current_year = timezone.now().year
        Enrollment.objects.create(
            student       = student,
            programme     = programme,
            status        = 'ENROLLED',
            academic_year = f"{current_year}/{current_year + 1}",
        )

        # Run AI placement for transparency and to surface recommendation on the frontend
        try:
            from ai_engine.predictors.course_placement import run_placement
            ai_result = run_placement(kcse_mean_grade=data.get('kcse_mean_grade',''), kcse_points=data.get('kcse_points'), areas_of_interest=data.get('areas_of_interest',''))
        except Exception:
            ai_result = None

        # Save next of kin if provided
        if data.get('kin_name') and data.get('kin_phone'):
            from students.Profiling.models import NextOfKin
            NextOfKin.objects.create(
                student      = student,
                full_name    = data.get('kin_name',''),
                relationship = data.get('kin_relationship','Guardian'),
                phone_number = data.get('kin_phone',''),
                id_number    = data.get('kin_id',''),
                is_primary   = True,
            )

        DOC_FIELD_MAP = {
            'kcse_cert':          'KCSE_CERT',
            'kcpe_cert':          'KCPE_CERT',
            'birth_cert':         'BIRTH_CERT',
            'national_id_doc':    'NATIONAL_ID',
            'guardian_id':        'GUARDIAN_ID',
            'application_letter': 'APPLICATION_LETTER',
            'passport_photo':     'PASSPORT_PHOTO',
        }
        docs_saved = []
        for field_name, doc_type in DOC_FIELD_MAP.items():
            file_obj = request.FILES.get(field_name)
            if file_obj:
                StudentDocument.objects.create(
                    student       = student,
                    document_type = doc_type,
                    file          = file_obj,
                    file_name     = file_obj.name,
                    file_size     = file_obj.size,
                )
                docs_saved.append(doc_type)

        docs_status = _check_docs_complete(student)

        return Response({
            'message':       'Application submitted successfully. Your application is under review.',
            'student_id':    student.id,
            'admission_number': student.admission_number,
            'status':        'PENDING',
            'programme':     programme.name,
            'docs_uploaded': docs_saved,
            'docs_complete': docs_status['complete'],
            'docs_missing':  docs_status['missing'],
            'ai_recommendation': ai_result,
        }, status=status.HTTP_201_CREATED)


class DocumentUploadView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes     = [MultiPartParser, FormParser]

    def post(self, request):
        from students.Profiling.models import StudentProfile
        from students.CourseEnrollment.document_models import StudentDocument, DOCUMENT_TYPES
        try:
            student = StudentProfile.objects.get(user=request.user)
        except StudentProfile.DoesNotExist:
            return Response({'error': 'Student profile not found.'}, status=404)

        doc_type = request.data.get('document_type')
        file_obj = request.FILES.get('file')
        if not doc_type or not file_obj:
            return Response({'error': 'document_type and file are required.'}, status=400)

        valid = [d[0] for d in DOCUMENT_TYPES]
        if doc_type not in valid:
            return Response({'error': f'Invalid document_type.'}, status=400)

        doc, created = StudentDocument.objects.update_or_create(
            student=student, document_type=doc_type,
            defaults={'file': file_obj, 'file_name': file_obj.name, 'file_size': file_obj.size, 'status': 'PENDING'}
        )
        return Response({'message': f'{"Uploaded" if created else "Replaced"} successfully.', 'document': _serialize_doc(doc)}, status=201 if created else 200)


class MyApplicationStatusView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from students.Profiling.models import StudentProfile
        try:
            student = StudentProfile.objects.get(user=request.user)
            return Response(_serialize_student(student, include_docs=True))
        except StudentProfile.DoesNotExist:
            return Response({'error': 'No application found.'}, status=404)


class ApplicationListView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        if _role(request.user) not in ('REGISTRAR','PRINCIPAL','DEPUTY_PRINCIPAL'):
            return Response({'error': 'Permission denied.'}, status=403)
        from students.Profiling.models import StudentProfile
        status_f = request.query_params.get('status','PENDING')
        qs = StudentProfile.objects.select_related('user').prefetch_related('enrollments__programme','documents')
        if status_f != 'ALL':
            qs = qs.filter(status=status_f)
        qs = qs.order_by('-created_at')
        data = []
        for student in qs:
            s = _serialize_student(student)
            s['docs_complete'] = _check_docs_complete(student)['complete']
            s['doc_count']     = student.documents.count()
            data.append(s)
        return Response({'count': len(data), 'status_filter': status_f, 'students': data})


class ApplicationDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        if _role(request.user) not in ('REGISTRAR','PRINCIPAL','DEPUTY_PRINCIPAL'):
            return Response({'error': 'Permission denied.'}, status=403)
        from students.Profiling.models import StudentProfile
        student = get_object_or_404(StudentProfile.objects.prefetch_related('documents','enrollments__programme','next_of_kin'), pk=pk)
        data = _serialize_student(student, include_docs=True)
        kin = student.next_of_kin.first()
        if kin:
            data['next_of_kin'] = {'full_name': kin.full_name, 'relationship': kin.relationship, 'phone': kin.phone_number, 'id_number': kin.id_number}
        return Response(data)


class ApproveApplicationView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        if _role(request.user) not in ('REGISTRAR','PRINCIPAL','DEPUTY_PRINCIPAL'):
            return Response({'error': 'Permission denied.'}, status=403)
        from accounts.models import notify
        from students.Profiling.models import StudentProfile

        student = get_object_or_404(StudentProfile, pk=pk)
        if student.status == 'ACTIVE':
            return Response({'error': 'Student is already active.'}, status=400)

        amount = request.data.get('registration_fee')
        if not amount:
            return Response({'error': 'registration_fee is required.'}, status=400)

        student.documents.filter(status='PENDING').update(
            status='APPROVED', reviewed_at=timezone.now(), reviewed_by=request.user
        )
        student.status = 'ACTIVE'
        student.save(update_fields=['status'])

        user = student.user
        user.is_active = True
        user.save(update_fields=['is_active'])

        # Create StudentLedger and Payment
        from finance.models import StudentLedger, Payment
        ledger = StudentLedger.objects.create(student=student)
        Payment.objects.create(
            ledger=ledger,
            amount=amount,
            status='VERIFIED',
            payment_method='BANK_TRANSFER',
            payment_source='MANUAL',
            recorded_by=request.user,
            verified_by=request.user,
            account_reference=student.admission_number,
            notes='Registration fee confirmed during approval'
        )

        notify(
            recipient=user,
            title='Application approved',
            body=f'Congratulations {student.user.get_full_name()}, your application has been approved and your admission number is {student.admission_number}.',
            notif_type='APPLICATION',
            link='/dashboard/student',
        )

        return Response({
            'message': f'{student.user.get_full_name()} approved and activated.',
            'admission_number': student.admission_number,
            'status': 'ACTIVE'
        })


class RejectApplicationView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        if _role(request.user) not in ('REGISTRAR','PRINCIPAL','DEPUTY_PRINCIPAL'):
            return Response({'error': 'Permission denied.'}, status=403)
        from accounts.models import notify
        from students.Profiling.models import StudentProfile

        student  = get_object_or_404(StudentProfile, pk=pk)
        reason   = request.data.get('reason','Application incomplete. Please resubmit required documents.')
        doc_types= request.data.get('rejected_docs',[])
        qs = student.documents.filter(document_type__in=doc_types) if doc_types else student.documents.filter(status='PENDING')
        qs.update(status='REJECTED', rejection_reason=reason, reviewed_at=timezone.now(), reviewed_by=request.user)
        student.status = 'PENDING'
        student.save(update_fields=['status'])

        notify(
            recipient=student.user,
            title='Application returned for corrections',
            body=f'Your application has been returned: {reason}',
            notif_type='APPLICATION',
            link='/register',
        )

        return Response({'message': f'Application returned to {student.user.get_full_name()} for corrections.', 'reason': reason})
