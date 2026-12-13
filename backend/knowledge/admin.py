from django.contrib import admin
from .models import StudentContribution, ContributorProfile

@admin.register(StudentContribution)
class ContributionAdmin(admin.ModelAdmin):
    list_display  = ['title','author','contribution_type','unit','status','upvote_count']
    list_filter   = ['status','contribution_type']
    search_fields = ['title','author__first_name']

@admin.register(ContributorProfile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ['student','badge','score','total_contributions']
    ordering     = ['-score']
