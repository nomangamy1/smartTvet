#later 
# finance/views.py  — called when payment is verified
'''
def confirm_fee_payment(student_profile):
    if student_profile.status == 'PENDING':
        student_profile.admission_number = generate_admission_number()
        student_profile.status = 'ACTIVE'
        student_profile.save()
        # Also activate their user login
        student_profile.user.is_active = True
        student_profile.user.save()
        # Send confirmation SMS/email
        notify_student(student_profile)
```

The registration flow becomes:
```
Step 1-6: Student fills form  →  status = PENDING, no admission number
                                  user account created but is_active = False

Finance: Fee payment received  →  admission_number generated
                                   status = ACTIVE
                                   user.is_active = True
                                   Student can now log in

                                   '''