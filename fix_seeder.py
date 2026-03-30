import sys
import os

path = 'backend/programmes/management/commands/seed_programmes.py'
with open(path, 'r') as f:
    lines = f.readlines()

new_lines = []
for line in lines:
    # 1. Remove the direct 'department' assignment that caused the TypeError
    if "'department': dept," in line:
        line = line.replace("'department': dept,", "")
    
    new_lines.append(line)
    
    # 2. Add the correct .set() logic after the update_or_create block
    if "prog, created = Programme.objects.update_or_create(" in line:
        # We find the end of the update_or_create call to insert the .set()
        pass 

# Since manual line parsing is tricky, let's just rewrite the loop block
# This replaces the loop with the correct logic
content = "".join(new_lines)
old_loop = """        for p_data in programmes:
            dept = dept_objs[p_data['dept']]
            prog, created = Programme.objects.update_or_create(
                code=p_data['code'],
                defaults={
                    'name': p_data['name'],
                    'level': p_data['level'],
                    'duration': p_data['duration'],
                    'min_grade': p_data['min_grade'],
                    'capacity': p_data['capacity'],
                }
            )"""

new_loop = """        for p_data in programmes:
            dept = dept_objs[p_data['dept']]
            prog, created = Programme.objects.update_or_create(
                code=p_data['code'],
                defaults={
                    'name': p_data['name'],
                    'level': p_data['level'],
                    'duration': p_data['duration'],
                    'min_grade': p_data['min_grade'],
                    'capacity': p_data['capacity'],
                }
            )
            # Correct way to handle the relationship:
            prog.departments.add(dept) 
            prog.save()"""

if old_loop in content:
    with open(path, 'w') as f:
        f.write(content.replace(old_loop, new_loop))
    print("✅ Seeder logic fixed.")
else:
    print("❌ Loop pattern not found. Please check line 105-115.")
