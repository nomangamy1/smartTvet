from rest_framework.views import APIView
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework import permissions
from rest_framework.response import Response
from django.shortcuts import get_object_or_404
from django.http import FileResponse
from django.utils import timezone
from resources.access import STAFF, student_profile, student_units, validate_classes, visible_contributions
from .models import StudentContribution, ContributionVote, ContributionComment, ContributorProfile, BADGE_LEVELS

def _role(user):
    return getattr(user.role, 'name', None)

MODERATORS = STAFF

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
        'file_url':          f'/knowledge/{c.pk}/file/' if c.file else None,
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
        'unit_id':           c.unit_id,
        'class_ids':         list(c.classes.values_list('id', flat=True)),
        'class_codes':       list(c.classes.values_list('code', flat=True)),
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
        qs = visible_contributions(request.user, StudentContribution.objects.filter(unit_id=unit_id)).select_related('author','unit').order_by('-upvote_count','-created_at')
        return Response([_serialize(c, request.user) for c in qs])


class MyContributionsView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request):
        qs = visible_contributions(request.user, StudentContribution.objects.filter(author=request.user)).select_related('unit').order_by('-created_at')
        return Response([_serialize(c, request.user) for c in qs])


class ContributionCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes     = [MultiPartParser, FormParser, JSONParser]

    def post(self, request):
        unit_id = request.data.get('unit_id')
        title   = request.data.get('title','').strip()
        if not unit_id or not title:
            return Response({'error': 'unit_id and title required.'}, status=400)
        student = student_profile(request.user) if _role(request.user) == 'STUDENT' else None
        if student is None:
            return Response({'error': 'An active student class is required.'}, status=403)
        unit = get_object_or_404(student_units(request.user), pk=unit_id)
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
        contrib.classes.add(student.class_group)
        profile = _get_or_create_profile(request.user)
        profile.total_contributions += 1
        profile.update_badge()
        profile.save()
        return Response({'message': 'Submitted for review.', 'id': contrib.id}, status=201)


class ContributionDetailView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        c = get_object_or_404(visible_contributions(request.user, StudentContribution.objects.all()), pk=pk)
        c.view_count += 1
        c.save(update_fields=['view_count'])
        return Response(_serialize(c, request.user))

    def delete(self, request, pk):
        c = get_object_or_404(visible_contributions(request.user, StudentContribution.objects.all()), pk=pk)
        if c.author != request.user and _role(request.user) not in MODERATORS:
            return Response({'error': 'Permission denied.'}, status=403)
        c.delete()
        return Response({'message': 'Deleted.'})


class VoteView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        c = get_object_or_404(visible_contributions(request.user, StudentContribution.objects.filter(status='APPROVED'), include_own=False), pk=pk)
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
        c = get_object_or_404(visible_contributions(request.user, StudentContribution.objects.filter(contribution_type='QUESTION', status='APPROVED')), pk=pk)
        return Response({'answer': c.answer})


class ModerationQueueView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request):
        if _role(request.user) not in MODERATORS:
            return Response({'error': 'Permission denied.'}, status=403)
        from django.db.models import Q
        qs = visible_contributions(request.user, StudentContribution.objects.filter(Q(status='PENDING') | Q(classes__isnull=True))).select_related('author','unit').distinct().order_by('created_at')
        return Response({'count': qs.count(), 'contributions': [_serialize(c, request.user) for c in qs]})


class ModerateView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def post(self, request, pk):
        if _role(request.user) not in MODERATORS:
            return Response({'error': 'Permission denied.'}, status=403)
        c      = get_object_or_404(visible_contributions(request.user, StudentContribution.objects.all()), pk=pk)
        action = request.data.get('action')
        note   = request.data.get('note','')
        if action == 'assign':
            classes = validate_classes(request.user, c.unit, request.data.get('class_ids'))
            student = student_profile(c.author)
            if len(classes) != 1 or student is None or student.class_group_id != classes[0].id or not student_units(c.author).filter(pk=c.unit_id).exists():
                return Response({'error': 'A contribution can only be assigned to its author’s current class and enrolled unit.'}, status=400)
            c.classes.set(classes)
            return Response({'message': 'Class assigned.'})
        if action == 'approve':
            if not c.classes.exists():
                return Response({'error': 'Assign the author’s class before approval.'}, status=400)
            if c.status != 'PENDING':
                return Response({'error': 'Only pending contributions can be approved.'}, status=400)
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
        c = get_object_or_404(visible_contributions(request.user, StudentContribution.objects.all()), pk=pk)
        return Response([{
            'id': cm.id, 'author': cm.author.get_full_name(),
            'role': _role(cm.author), 'text': cm.text,
            'created_at': cm.created_at.isoformat(),
        } for cm in c.comments.select_related('author').order_by('created_at')])

    def post(self, request, pk):
        c = get_object_or_404(visible_contributions(request.user, StudentContribution.objects.filter(status='APPROVED')), pk=pk)
        text = request.data.get('text','').strip()
        if not text:
            return Response({'error': 'Text required.'}, status=400)
        cm = ContributionComment.objects.create(contribution=c, author=request.user, text=text)
        return Response({'id': cm.id, 'message': 'Posted.'}, status=201)


class ContributionFileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        contribution = get_object_or_404(visible_contributions(request.user, StudentContribution.objects.all()), pk=pk)
        if not contribution.file:
            return Response({'error': 'File not found.'}, status=404)
        response = FileResponse(contribution.file.open('rb'), as_attachment=True, filename=contribution.file_name)
        response['Cache-Control'] = 'private, no-store'
        return response


class LeaderboardView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request):
        if _role(request.user) == 'TRAINER':
            return Response({'detail': 'Trainer access to the institution-wide leaderboard is unavailable until it can be scoped.'}, status=403)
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
