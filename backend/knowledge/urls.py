from django.urls import path
from .views import (
    ContributionsByUnitView, MyContributionsView,
    ContributionCreateView, ContributionDetailView,
    VoteView, RevealAnswerView,
    ModerationQueueView, ModerateView,
    CommentView, LeaderboardView, MyProfileView, ContributionFileView,
)

urlpatterns = [
    path('',                             ContributionCreateView.as_view(),  name='contribution-create'),
    path('mine/',                        MyContributionsView.as_view(),      name='my-contributions'),
    path('leaderboard/',                 LeaderboardView.as_view(),          name='leaderboard'),
    path('moderation/',                  ModerationQueueView.as_view(),      name='moderation-queue'),
    path('my-profile/',                  MyProfileView.as_view(),            name='contributor-profile'),
    path('unit/<int:unit_id>/',          ContributionsByUnitView.as_view(),  name='unit-contributions'),
    path('<int:pk>/',                    ContributionDetailView.as_view(),   name='contribution-detail'),
    path('<int:pk>/file/',               ContributionFileView.as_view(),     name='contribution-file'),
    path('<int:pk>/vote/',               VoteView.as_view(),                 name='vote'),
    path('<int:pk>/reveal-answer/',      RevealAnswerView.as_view(),         name='reveal-answer'),
    path('<int:pk>/moderate/',           ModerateView.as_view(),             name='moderate'),
    path('<int:pk>/comments/',           CommentView.as_view(),              name='contribution-comments'),
]
