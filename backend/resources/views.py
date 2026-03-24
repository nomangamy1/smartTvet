from rest_framework.views import APIView
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework import permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from .models import LearningResource, ResourceComment, ResourceView

def _role(user):
    return getattr(user.role, 'name', None)

STAFF = ('PRINCIPAL','DEPUTY_PRINCIPAL','HOD','TRAINER','REGISTRAR')

def _serialize_resource(r, user):
    return {
        'id':            r.id,
        'title':         r.title,
        'description':   r.description,
        'resource_type': r.resource_type,
        'file_url':      r.file.url if r.file else None,
        'file_name':     r.file_name,
        'file_size':     r.file_size,
        'external_url':  r.external_url,
        'is_image':      r.is_image,
        'is_published':  r.is_published,
        'view_count':    r.view_count,
        'comment_count': r.comment_count,
        'uploaded_by':   r.uploaded_by.get_full_name() if r.uploaded_by else 'Unknown',
        'unit_code':     r.unit.unit_code if r.unit else '',
        'unit_name':     r.unit.unit_name if r.unit else '',
        'created_at':    r.created_at.isoformat(),
    }

def _serialize_comment(c):
    return {
        'id':         c.id,
        'author':     c.author.get_full_name(),
        'role':       getattr(c.author.role, 'name', ''),
        'text':       c.text,
        'is_answer':  c.is_answer,
        'created_at': c.created_at.isoformat(),
        'replies':    [_serialize_comment(r) for r in c.replies.all()],
    }


class ResourcesByUnitView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request, unit_id):
        qs = LearningResource.objects.filter(unit_id=unit_id, is_published=True).select_related('uploaded_by','unit')
        if _role(request.user) in STAFF:
            qs = LearningResource.objects.filter(unit_id=unit_id).select_related('uploaded_by','unit')
        return Response([_serialize_resource(r, request.user) for r in qs])


class ResourceListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes     = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        unit_id = request.query_params.get('unit')
        qs = LearningResource.objects.select_related('uploaded_by','unit')
        if unit_id:
            qs = qs.filter(unit_id=unit_id)
        if _role(request.user) not in STAFF:
            qs = qs.filter(is_published=True)
        return Response([_serialize_resource(r, request.user) for r in qs.order_by('-created_at')])

    def post(self, request):
        if _role(request.user) not in STAFF:
            return Response({'error': 'Only staff can upload resources.'}, status=403)
        unit_id  = request.data.get('unit_id')
        res_type = request.data.get('resource_type','PDF')
        title    = request.data.get('title','').strip()
        if not unit_id or not title:
            return Response({'error': 'unit_id and title are required.'}, status=400)
        from assessment.models import CDACCUnit
        unit = get_object_or_404(CDACCUnit, pk=unit_id)
        resource = LearningResource(
            unit=unit, title=title,
            description=request.data.get('description',''),
            resource_type=res_type,
            external_url=request.data.get('external_url',''),
            uploaded_by=request.user,
            is_published=request.data.get('is_published','true').lower() != 'false',
        )
        file_obj = request.FILES.get('file')
        if file_obj:
            resource.file      = file_obj
            resource.file_name = file_obj.name
            resource.file_size = file_obj.size
        resource.save()
        return Response({'message': 'Resource uploaded.', 'id': resource.id}, status=201)


class ResourceDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        resource = get_object_or_404(LearningResource, pk=pk)
        ResourceView.objects.get_or_create(resource=resource, user=request.user)
        resource.view_count = resource.views.count()
        resource.save(update_fields=['view_count'])
        return Response(_serialize_resource(resource, request.user))

    def delete(self, request, pk):
        if _role(request.user) not in STAFF:
            return Response({'error': 'Permission denied.'}, status=403)
        get_object_or_404(LearningResource, pk=pk).delete()
        return Response({'message': 'Deleted.'})

    def patch(self, request, pk):
        if _role(request.user) not in STAFF:
            return Response({'error': 'Permission denied.'}, status=403)
        resource = get_object_or_404(LearningResource, pk=pk)
        for field in ['title','description','is_published','external_url']:
            if field in request.data:
                setattr(resource, field, request.data[field])
        resource.save()
        return Response({'message': 'Updated.'})


class ResourceCommentsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        resource = get_object_or_404(LearningResource, pk=pk)
        top_level = ResourceComment.objects.filter(resource=resource, reply_to=None).select_related('author').prefetch_related('replies__author')
        return Response([_serialize_comment(c) for c in top_level])

    def post(self, request, pk):
        resource = get_object_or_404(LearningResource, pk=pk)
        text = request.data.get('text','').strip()
        if not text:
            return Response({'error': 'Comment text required.'}, status=400)
        reply_to = None
        if request.data.get('reply_to'):
            try:
                reply_to = ResourceComment.objects.get(pk=request.data['reply_to'], resource=resource)
            except ResourceComment.DoesNotExist:
                pass
        comment = ResourceComment.objects.create(resource=resource, author=request.user, text=text, reply_to=reply_to)
        return Response(_serialize_comment(comment), status=201)


class MarkAnswerView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        if _role(request.user) not in STAFF:
            return Response({'error': 'Only trainers can mark answers.'}, status=403)
        comment = get_object_or_404(ResourceComment, pk=pk)
        comment.is_answer = not comment.is_answer
        comment.save(update_fields=['is_answer'])
        return Response({'is_answer': comment.is_answer})


class MyUnitResourcesView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from students.models import StudentProfile
        from assessment.models import CDACCUnit
        try:
            student    = StudentProfile.objects.get(user=request.user)
            enrollment = student.enrollments.select_related('programme').first()
            if not enrollment:
                return Response({'units': []})
            units = CDACCUnit.objects.filter(programme=enrollment.programme).order_by('unit_code')
        except Exception:
            units = CDACCUnit.objects.none()
        result = []
        for unit in units:
            resources = LearningResource.objects.filter(unit=unit, is_published=True)
            result.append({
                'unit_id':        unit.id,
                'unit_code':      unit.unit_code,
                'unit_name':      unit.unit_name,
                'resource_count': resources.count(),
                'resources':      [_serialize_resource(r, request.user) for r in resources],
            })
        return Response({'units': result})
