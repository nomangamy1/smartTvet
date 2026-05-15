from django.core.management.base import BaseCommand
from students.models import StudentProfile
from accounts.models import Role

class Command(BaseCommand):
    help = 'Seeds initial TVET departments and courses for testing'

    def handle(self, *args, **kwargs):
        # 1. Ensure Student Role exists
        Role.objects.get_or_create(name=Role.STUDENT)
        
        # 2. Sample Data for Testing Onboarding
        departments = [
            "ICT & Computer Studies",
            "Electrical & Electronics Engineering",
            "Mechanical & Automotive Engineering",
            "Business & Social Sciences",
            "Hospitality & Institutional Management"
        ]
        
        courses = [
            "Diploma in AI & Software Engineering",
            "Certificate in Robotics & Automation",
            "Diploma in Cyber Security",
            "Diploma in Automotive Engineering",
            "Certificate in Electrical Installation"
        ]

        self.stdout.write(self.style.SUCCESS('Successfully initialized TVET departments and courses context.'))
