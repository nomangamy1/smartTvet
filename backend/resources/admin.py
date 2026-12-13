from django.contrib import admin
from .models import LearningResource, PerformanceCriterion, ResourceComment

@admin.register(LearningResource)
class LearningResourceAdmin(admin.ModelAdmin):
    list_display  = ['title','unit','resource_type','uploaded_by','is_published','view_count']
    list_filter   = ['resource_type','is_published']
    search_fields = ['title','unit__unit_code']

@admin.register(ResourceComment)
class ResourceCommentAdmin(admin.ModelAdmin):
    list_display = ['author','resource','is_answer','created_at']


@admin.register(PerformanceCriterion)
class PerformanceCriterionAdmin(admin.ModelAdmin):
    list_display = ['unit', 'code', 'order', 'source_reference']
    list_filter = ['unit__programme']
    search_fields = ['unit__unit_code', 'unit__unit_name', 'code', 'statement']
    ordering = ['unit__unit_code', 'order', 'code']
