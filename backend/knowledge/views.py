from rest_framework.views import APIView
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework import permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.utils import timezone
from .models import StudentContribution, ContributionVote, ContributionComment, ContributorProfile, BADGE_LEVELS

def _role(user):
    return getattr(user.role, 'name', None)

MODERATORS = ('PRINCIPAL','DEPUTY_PRINCIPAL','HOD','TRAINER','REGISTRAR')

def _get_or_create_profile(user):
    p, _ = ContributorProfile.objects.get_or_create(student=user)
    return p

def _serialize(c, user=None):
    has_voted = False
    if user:
        has_voted = ContributionVote.objects.filter(contribution=c, voter=user).exists()
    profile = ContributorProfile.objects.filter(student=c.author).first()
    return {
        'id':                c.id,
        'title':             c.title,
        'description':       c.description,
        'body':              c.body,
        'contribution_type': c.contribution_type,
        'file_url':          c.file.url if c.file else None,
        'file_name':         c.file_name,
        'is_image':          c.is_image,
        'external_url':      c.external_url,
        'status':            c.status,
        'upvote_count':      c.upvote_count,
        'view_count':        c.view_count,
        'has_voted':         has_voted,
        'comment_count':     c.comments.count(),
        'unit_code':         c.unit.unit_code if c.unit else '',
        'unit_name':         c.unit.unit_name if c.unit else '',
        'author_name':       c.author.get_full_name(),
        'author_badge':      profile.badge if profile else 'NEWCOMER',
        'author_score':      profile.score if profile else 0,
        'author_email':      c.author.email if (profile and profile.share_email) else None,
        'created_at':        c.created_at.isoformat(),
        'moderation_note':   c.moderation_note,
    }


class ContributionsByUnitView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request, unit_id):
        qs = StudentContribution.objects.filter(unit_id=unit_id, status='APPROVED').select_related('author','unit').order_by('-upvote_count','-created_at')
        if _role(request.user) in MODERATORS:
            qs = StudentContribution.objects.filter(unit_id=unit_id).select_related('author','unit').order_by('-created_at')
        return Response([_serialize(c, request.user) for c in qs])


class MyContributionsView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request):
        qs = StudentContribution.objects.filter(author=request.user).select_related('unit').order_by('-created_at')
        return Response([_serialize(c, request.user) for c in qs])


class ContributionCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes     = [MultiPartParser, FormParser, JSONParser]

    def post(self, request):
        unit_id = request.data.get('unit_id')
        title   = request.data.get('title','').strip()
        if not unit_id or not title:
            return Response({'error': 'unit_id and title required.'}, status=400)
        from assessment.models import CDACCUnit
        unit   = get_object_or_404(CDACCUnit, pk=unit_id)
        contrib = StudentContribution(
            unit=unit, author=request.user,
            contribution_type=request.data.get('contribution_type','NOTE'),
            title=title,
            description=request.data.get('description',''),
            body=request.data.get('body',''),
            answer=request.data.get('answer',''),
            external_url=request.data.get('external_url',''),
            status='PENDING',
        )
        file_obj = request.FILES.get('file')
        if file_obj:
            contrib.file      = file_obj
            contrib.file_name = file_obj.name
            contrib.file_size = file_obj.size
        contrib.save()
        profile = _get_or_create_profile(request.user)
        profile.total_contributions += 1
        profile.update_badge()
        profile.save()
        return Response({'message': 'Submitted for review.', 'id': contrib.id}, status=201)


class ContributionDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        c = get_object_or_404(StudentContribution, pk=pk)
        if c.status != 'APPROVED' and _role(request.user) not in MODERATORS and c.author != request.user:
            return Response({'error': 'Not available.'}, status=404)
        c.view_count += 1
        c.save(update_fields=['view_count'])
        return Response(_serialize(c, request.user))

    def delete(self, request, pk):
        c = get_object_or_404(StudentContribution, pk=pk)
        if c.author != request.user and _role(request.user) not in MODERATORS:
            return Response({'error': 'Permission denied.'}, status=403)
        c.delete()
        return Response({'message': 'Deleted.'})


class VoteView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        c = get_object_or_404(StudentContribution, pk=pk, status='APPROVED')
        if c.author == request.user:
            return Response({'error': 'Cannot upvote your own contribution.'}, status=400)
        vote, created = ContributionVote.objects.get_or_create(contribution=c, voter=request.user)
        profile = _get_or_create_profile(c.author)
        if not created:
            vote.delete()
            c.upvote_count      = max(0, c.upvote_count - 1)
            profile.score       = max(0, profile.score - 1)
            profile.total_upvotes = max(0, profile.total_upvotes - 1)
        else:
            c.upvote_count      += 1
            profile.score       += 1
            profile.total_upvotes += 1
        c.save(update_fields=['upvote_count'])
        profile.update_badge()
        profile.save()
        return Response({'voted': created, 'upvote_count': c.upvote_count})


class RevealAnswerView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request, pk):
        c = get_object_or_404(StudentContribution, pk=pk, contribution_type='QUESTION', status='APPROVED')
        return Response({'answer': c.answer})


class ModerationQueueView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request):
        if _role(request.user) not in MODERATORS:
            return Response({'error': 'Permission denied.'}, status=403)
        qs = StudentContribution.objects.filter(status='PENDING').select_related('author','unit').order_by('created_at')
        if _role(request.user) in ('HOD','TRAINER') and request.user.department:
            prog_ids = request.user.department.programmes.values_list('id', flat=True)
            qs = qs.filter(unit__programme_id__in=prog_ids)
        return Response({'count': qs.count(), 'contributions': [_serialize(c, request.user) for c in qs]})


class ModerateView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request, pk):
        if _role(request.user) not in MODERATORS:
            return Response({'error': 'Permission denied.'}, status=403)
        c      = get_object_or_404(StudentContribution, pk=pk)
        action = request.data.get('action')
        note   = request.data.get('note','')
        if action == 'approve':
            c.status = 'APPROVED'; c.moderation_note = note
            c.moderated_by = request.user; c.moderated_at = timezone.now()
            c.save()
            profile = _get_or_create_profile(c.author)
            profile.score += 2; profile.update_badge(); profile.save()
            return Response({'message': 'Approved.'})
        elif action == 'reject':
            c.status = 'REJECTED'; c.moderation_note = note or 'Does not meet quality standards.'
            c.moderated_by = request.user; c.moderated_at = timezone.now()
            c.save()
            return Response({'message': 'Rejected.'})
        return Response({'error': 'action must be approve or reject.'}, status=400)


class CommentView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request, pk):
        c = get_object_or_404(StudentContribution, pk=pk)
        return Response([{
            'id': cm.id, 'author': cm.author.get_full_name(),
            'role': _role(cm.author), 'text': cm.text,
            'created_at': cm.created_at.isoformat(),
        } for cm in c.comments.select_related('author').order_by('created_at')])

    def post(self, request, pk):
        c = get_object_or_404(StudentContribution, pk=pk, status='APPROVED')
        text = request.data.get('text','').strip()
        if not text:
            return Response({'error': 'Text required.'}, status=400)
        cm = ContributionComment.objects.create(contribution=c, author=request.user, text=text)
        return Response({'id': cm.id, 'message': 'Posted.'}, status=201)


class LeaderboardView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request):
        qs = ContributorProfile.objects.select_related('student').filter(score__gt=0).order_by('-score')[:20]
        badge_labels = {b[0]: b[1] for b in BADGE_LEVELS}
        return Response([{
            'rank': i+1, 'name': p.student.get_full_name(),
            'badge': p.badge, 'badge_label': badge_labels.get(p.badge, p.badge),
            'score': p.score, 'contributions': p.total_contributions,
            'upvotes': p.total_upvotes, 'share_email': p.share_email,
            'email': p.student.email if p.share_email else None,
        } for i, p in enumerate(qs)])


class MyProfileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        profile = _get_or_create_profile(request.user)
        badge_labels = {b[0]: b[1] for b in BADGE_LEVELS}
        next_badge = None
        for badge, label, threshold in BADGE_LEVELS:
            if profile.score < threshold:
                next_badge = {'badge': badge, 'label': label, 'threshold': threshold, 'needed': threshold - profile.score}
                break
        return Response({
            'score': profile.score, 'badge': profile.badge,
            'badge_label': badge_labels.get(profile.badge, profile.badge),
            'total_contributions': profile.total_contributions,
            'total_upvotes': profile.total_upvotes,
            'share_email': profile.share_email, 'bio': profile.bio,
            'next_badge': next_badge,
        })

    def put(self, request):
        profile = _get_or_create_profile(request.user)
        if 'share_email' in request.data:
            profile.share_email = bool(request.data['share_email'])
        if 'bio' in request.data:
            profile.bio = request.data['bio']
        profile.save()
        return Response({'message': 'Updated.'})
