from rest_framework.views import APIView
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework import permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.http import FileResponse
from .access import (
    STAFF, classes_for_unit, staff_units, student_units, validate_classes,
    visible_resources,
)
from .models import LearningResource, ResourceComment, ResourceView

def _role(user):
    return getattr(user.role, 'name', None)

MAX_RESOURCE_BYTES = 10 * 1024 * 1024
ALLOWED_RESOURCE_TYPES = {'PDF', 'WORD', 'IMAGE', 'LINK'}

def _serialize_resource(r, user):
    return {
        'id':            r.id,
        'title':         r.title,
        'description':   r.description,
        'resource_type': r.resource_type,
        'file_url':      f'/resources/{r.pk}/file/' if r.file else None,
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
        'class_ids':     list(r.classes.values_list('id', flat=True)),
        'class_codes':   list(r.classes.values_list('code', flat=True)),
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
        'replies':    [_serialize_comment(r) for r in c.replies.filter(resource=c.resource)],
    }


class ResourcesByUnitView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request, unit_id):
        qs = visible_resources(request.user, LearningResource.objects.filter(unit_id=unit_id)).select_related('uploaded_by','unit')
        return Response([_serialize_resource(r, request.user) for r in qs])


class ResourceListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes     = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        unit_id = request.query_params.get('unit')
        qs = visible_resources(request.user, LearningResource.objects.select_related('uploaded_by','unit'))
        if unit_id:
            qs = qs.filter(unit_id=unit_id)
        return Response([_serialize_resource(r, request.user) for r in qs.order_by('-created_at')])

    def post(self, request):
        if _role(request.user) not in STAFF:
            return Response({'error': 'Only staff can upload resources.'}, status=403)
        unit_id  = request.data.get('unit_id')
        res_type = request.data.get('resource_type','PDF')
        title    = request.data.get('title','').strip()
        if not unit_id or not title:
            return Response({'error': 'unit_id and title are required.'}, status=400)
        if res_type not in ALLOWED_RESOURCE_TYPES:
            return Response({'error': 'Invalid resource type.'}, status=400)
        external_url = request.data.get('external_url','').strip()
        if res_type == 'LINK' and not external_url:
            return Response({'error': 'A URL is required for link resources.'}, status=400)
        unit = get_object_or_404(staff_units(request.user), pk=unit_id)
        class_ids = request.data.getlist('class_ids') if hasattr(request.data, 'getlist') else request.data.get('class_ids')
        classes = validate_classes(request.user, unit, class_ids)
        resource = LearningResource(
            unit=unit, title=title,
            description=request.data.get('description',''),
            resource_type=res_type,
            external_url=external_url,
            uploaded_by=request.user,
            is_published=request.data.get('is_published','true').lower() != 'false',
        )
        file_obj = request.FILES.get('file')
        if file_obj:
            if file_obj.size > MAX_RESOURCE_BYTES:
                return Response({'error': 'The resource file must be no larger than 10 MB.'}, status=400)
            resource.file      = file_obj
            resource.file_name = file_obj.name
            resource.file_size = file_obj.size
        resource.save()
        resource.classes.set(classes)
        return Response({'message': 'Resource uploaded.', 'id': resource.id}, status=201)


class ResourceDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        resource = get_object_or_404(visible_resources(request.user, LearningResource.objects.all()), pk=pk)
        ResourceView.objects.get_or_create(resource=resource, user=request.user)
        resource.view_count = resource.views.count()
        resource.save(update_fields=['view_count'])
        return Response(_serialize_resource(resource, request.user))

    def delete(self, request, pk):
        if _role(request.user) not in STAFF:
            return Response({'error': 'Permission denied.'}, status=403)
        get_object_or_404(visible_resources(request.user, LearningResource.objects.all()), pk=pk).delete()
        return Response({'message': 'Deleted.'})

    def patch(self, request, pk):
        if _role(request.user) not in STAFF:
            return Response({'error': 'Permission denied.'}, status=403)
        resource = get_object_or_404(visible_resources(request.user, LearningResource.objects.all()), pk=pk)
        if 'class_ids' in request.data:
            class_ids = request.data.getlist('class_ids') if hasattr(request.data, 'getlist') else request.data.get('class_ids')
            resource.classes.set(validate_classes(request.user, resource.unit, class_ids))
        for field in ['title','description','is_published','external_url']:
            if field in request.data:
                setattr(resource, field, request.data[field])
        resource.save()
        return Response({'message': 'Updated.'})


class ResourceCommentsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        resource = get_object_or_404(visible_resources(request.user, LearningResource.objects.all()), pk=pk)
        top_level = ResourceComment.objects.filter(resource=resource, reply_to=None).select_related('author').prefetch_related('replies__author')
        return Response([_serialize_comment(c) for c in top_level])

    def post(self, request, pk):
        resource = get_object_or_404(visible_resources(request.user, LearningResource.objects.all()), pk=pk)
        text = request.data.get('text','').strip()
        if not text:
            return Response({'error': 'Comment text required.'}, status=400)
        reply_to = None
        if request.data.get('reply_to'):
            reply_to = get_object_or_404(ResourceComment, pk=request.data['reply_to'], resource=resource)
        comment = ResourceComment.objects.create(resource=resource, author=request.user, text=text, reply_to=reply_to)
        return Response(_serialize_comment(comment), status=201)


class MarkAnswerView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        if _role(request.user) not in STAFF:
            return Response({'error': 'Only trainers can mark answers.'}, status=403)
        comment = get_object_or_404(ResourceComment, pk=pk, resource__in=visible_resources(request.user, LearningResource.objects.all()))
        comment.is_answer = not comment.is_answer
        comment.save(update_fields=['is_answer'])
        return Response({'is_answer': comment.is_answer})


class MyUnitResourcesView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        units = staff_units(request.user) if _role(request.user) in STAFF else student_units(request.user)
        units = units.order_by('unit_code')
        result = []
        for unit in units:
            resources = visible_resources(request.user, LearningResource.objects.filter(unit=unit))
            result.append({
                'unit_id':        unit.id,
                'unit_code':      unit.unit_code,
                'unit_name':      unit.unit_name,
                'resource_count': resources.count(),
                'resources':      [_serialize_resource(r, request.user) for r in resources],
            })
        return Response({'units': result})


class TeachingOptionsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        units = staff_units(request.user).order_by('unit_code')
        return Response([{
            'id': unit.id,
            'unit_code': unit.unit_code,
            'unit_name': unit.unit_name,
            'classes': [{'id': group.id, 'code': group.code} for group in classes_for_unit(request.user, unit)],
        } for unit in units])


class ResourceFileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        resource = get_object_or_404(visible_resources(request.user, LearningResource.objects.all()), pk=pk)
        if not resource.file:
            return Response({'error': 'File not found.'}, status=404)
        response = FileResponse(resource.file.open('rb'), as_attachment=True, filename=resource.file_name)
        response['Cache-Control'] = 'private, no-store'
        return response
