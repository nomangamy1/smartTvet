from django.contrib import admin
from .models import AttachmentCompany, AttachmentPlacement, AttachmentReport, AIAttachmentRecommendation

@admin.register(AttachmentCompany)
class AttachmentCompanyAdmin(admin.ModelAdmin):
    list_display  = ['name','sector','county','max_students_per_intake','total_students_hosted','hire_after_attachment_count','is_verified','is_active']
    list_filter   = ['sector','county','is_verified','is_active']
    search_fields = ['name','county','contact_person']

@admin.register(AttachmentPlacement)
class AttachmentPlacementAdmin(admin.ModelAdmin):
    list_display  = ['student','company','programme','status','start_date','end_date','supervisor_score','was_hired_after']
    list_filter   = ['status','programme','was_hired_after']
    search_fields = ['student__admission_number','student__user__first_name','company__name']

@admin.register(AttachmentReport)
class AttachmentReportAdmin(admin.ModelAdmin):
    list_display  = ['placement','report_type','week_number','submitted_at']
    list_filter   = ['report_type']

@admin.register(AIAttachmentRecommendation)
class AIAttachmentRecommendationAdmin(admin.ModelAdmin):
    list_display  = ['student','programme','generated_at','is_active']
    list_filter   = ['is_active','programme']
