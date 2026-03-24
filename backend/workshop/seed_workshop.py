"""
Seed command for RVTTI Workshop & Equipment data.

RVTTI (Rift Valley Technical Training Institute) — Nakuru, Kenya
15+ departments, each with dedicated labs/workshops.
Equipment funded by GoK, ADB, World Bank.
Consumables reflect actual Kenyan TVET workshop materials.
"""
from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import date, timedelta
from workshop.models import Workshop, Equipment, Consumable
from accounts.models import Department  # noqa


# ── RVTTI Department → Workshop mapping ──────────────────────
# Format: (dept_code, workshop_code, name, type, capacity, location)
WORKSHOPS = [
    # Computing & Informatics
    ('ICT', 'RVTTI/ICT/LAB1',  'Computer Lab 1 — Programming',        'LAB',      30, 'Block A, Room 101'),
    ('ICT', 'RVTTI/ICT/LAB2',  'Computer Lab 2 — Networking & CCNA',  'LAB',      25, 'Block A, Room 102'),
    ('ICT', 'RVTTI/ICT/LAB3',  'Graphics & Multimedia Studio',         'STUDIO',   20, 'Block A, Room 103'),

    # Electrical & Electronics Engineering
    ('EEE', 'RVTTI/EEE/LAB1',  'Electrical Fundamentals Lab',          'LAB',      24, 'Block B, Room 201'),
    ('EEE', 'RVTTI/EEE/LAB2',  'PLC, Automation & Control Lab',        'LAB',      20, 'Block B, Room 202'),
    ('EEE', 'RVTTI/EEE/LAB3',  'Solar & Renewable Energy Lab',         'LAB',      18, 'Block B, Room 203'),

    # Mechanical Engineering
    ('MEC', 'RVTTI/MEC/WS1',   'Fitting & Machining Workshop',         'WORKSHOP', 20, 'Block C, Bay 1'),
    ('MEC', 'RVTTI/MEC/WS2',   'Welding & Fabrication Workshop',       'WORKSHOP', 16, 'Block C, Bay 2'),

    # Automotive Engineering
    ('AUT', 'RVTTI/AUT/GAR1',  'Automotive Workshop — Light Vehicles', 'GARAGE',   12, 'Block D, Garage 1'),
    ('AUT', 'RVTTI/AUT/GAR2',  'Diesel & Commercial Vehicles',         'GARAGE',   10, 'Block D, Garage 2'),

    # Building & Civil Engineering
    ('CON', 'RVTTI/CON/WS1',   'Building Construction Workshop',       'WORKSHOP', 20, 'Block E, Open Bay'),
    ('CON', 'RVTTI/CON/LAB1',  'Surveying & Drawing Lab',              'LAB',      18, 'Block E, Room 301'),

    # Hospitality & Tourism
    ('HOS', 'RVTTI/HOS/KIT1',  'Commercial Training Kitchen A',        'KITCHEN',  16, 'Block F, Kitchen 1'),
    ('HOS', 'RVTTI/HOS/KIT2',  'Pastry & Bakery Kitchen',              'KITCHEN',  12, 'Block F, Kitchen 2'),
    ('HOS', 'RVTTI/HOS/REST1', 'Restaurant Service Training Room',      'STUDIO',   20, 'Block F, Room 401'),

    # Fashion Design & Garment Making
    ('FAD', 'RVTTI/FAD/STU1',  'Garment Making Studio A',              'STUDIO',   20, 'Block G, Room 501'),
    ('FAD', 'RVTTI/FAD/STU2',  'Textile & Embroidery Studio',          'STUDIO',   15, 'Block G, Room 502'),

    # Agriculture & Agri-business
    ('AGR', 'RVTTI/AGR/FARM1', 'Crop Science Demonstration Farm',      'FARM',     25, 'Farm Block, Plot 1'),
    ('AGR', 'RVTTI/AGR/LAB1',  'Soil & Plant Science Lab',             'LAB',      20, 'Block H, Room 601'),

    # Health Science & Community Development
    ('HLT', 'RVTTI/HLT/CLN1',  'Clinical Skills Lab',                  'CLINIC',   18, 'Block I, Room 701'),
    ('HLT', 'RVTTI/HLT/CLN2',  'Pharmacy & First Aid Lab',             'CLINIC',   15, 'Block I, Room 702'),

    # Business Administration
    ('BUS', 'RVTTI/BUS/LAB1',  'Business Computing Lab',               'LAB',      30, 'Block J, Room 801'),

    # Library / Common Resources
    ('ICT', 'RVTTI/COM/LIB1',  'Resource Centre & e-Library',         'LIBRARY',  40, 'Block A, Ground Floor'),
]

# ── Equipment per workshop ────────────────────────────────────
# (workshop_code, asset_no, name, category, make, model, condition, days_since_svc, cost_kes, funding)
EQUIPMENT = [

    # === ICT LAB 1 — Programming ===
    ('RVTTI/ICT/LAB1', 'RVTTI/ICT/L1/001', 'Dell OptiPlex 3080 Desktop',   'Computers',    'Dell',    'OptiPlex 3080', 'GOOD',      120, 85000,  'ADB'),
    ('RVTTI/ICT/LAB1', 'RVTTI/ICT/L1/002', 'Dell OptiPlex 3080 Desktop',   'Computers',    'Dell',    'OptiPlex 3080', 'GOOD',      120, 85000,  'ADB'),
    ('RVTTI/ICT/LAB1', 'RVTTI/ICT/L1/003', 'Dell OptiPlex 3080 Desktop',   'Computers',    'Dell',    'OptiPlex 3080', 'FAIR',      400, 85000,  'ADB'),
    ('RVTTI/ICT/LAB1', 'RVTTI/ICT/L1/010', 'HP LaserJet Pro M404dn',       'Printers',     'HP',      'M404dn',        'GOOD',       60, 45000,  'GOVERNMENT'),
    ('RVTTI/ICT/LAB1', 'RVTTI/ICT/L1/011', 'Epson EB-X51 Projector',       'AV Equipment', 'Epson',   'EB-X51',        'GOOD',       90, 55000,  'GOVERNMENT'),
    ('RVTTI/ICT/LAB1', 'RVTTI/ICT/L1/012', 'Epson EB-X51 Projector',       'AV Equipment', 'Epson',   'EB-X51',        'POOR',      500, 55000,  'GOVERNMENT'),

    # === ICT LAB 2 — Networking ===
    ('RVTTI/ICT/LAB2', 'RVTTI/ICT/L2/001', 'Cisco Catalyst 2960 Switch',   'Networking',   'Cisco',   '2960',          'GOOD',      180, 180000, 'WORLD_BANK'),
    ('RVTTI/ICT/LAB2', 'RVTTI/ICT/L2/002', 'Cisco 1941 Router',            'Networking',   'Cisco',   '1941',          'GOOD',      180, 220000, 'WORLD_BANK'),
    ('RVTTI/ICT/LAB2', 'RVTTI/ICT/L2/003', 'Cisco 1941 Router',            'Networking',   'Cisco',   '1941',          'FAIR',      400, 220000, 'WORLD_BANK'),
    ('RVTTI/ICT/LAB2', 'RVTTI/ICT/L2/010', 'APC 1500VA UPS',               'Power',        'APC',     '1500VA',        'GOOD',       45, 35000,  'GOVERNMENT'),
    ('RVTTI/ICT/LAB2', 'RVTTI/ICT/L2/011', 'Network Rack 12U',             'Infrastructure','Rack42', '12U',           'GOOD',     1000, 22000,  'WORLD_BANK'),

    # === EEE LAB 1 — Fundamentals ===
    ('RVTTI/EEE/LAB1', 'RVTTI/EEE/L1/001', 'Rigol DS1054Z Oscilloscope',   'Test Equipment','Rigol',  'DS1054Z',       'GOOD',       90, 45000,  'ADB'),
    ('RVTTI/EEE/LAB1', 'RVTTI/EEE/L1/002', 'Rigol DS1054Z Oscilloscope',   'Test Equipment','Rigol',  'DS1054Z',       'GOOD',       90, 45000,  'ADB'),
    ('RVTTI/EEE/LAB1', 'RVTTI/EEE/L1/003', 'Rigol DS1054Z Oscilloscope',   'Test Equipment','Rigol',  'DS1054Z',       'FAIR',      380, 45000,  'ADB'),
    ('RVTTI/EEE/LAB1', 'RVTTI/EEE/L1/010', 'Mastech HY3005 Power Supply',  'Power Equipment','Mastech','HY3005',      'GOOD',      120, 18000,  'GOVERNMENT'),
    ('RVTTI/EEE/LAB1', 'RVTTI/EEE/L1/011', 'Mastech HY3005 Power Supply',  'Power Equipment','Mastech','HY3005',      'POOR',      600, 18000,  'GOVERNMENT'),
    ('RVTTI/EEE/LAB1', 'RVTTI/EEE/L1/012', 'Hakko FX-888D Soldering Stn',  'Hand Tools',   'Hakko',   'FX-888D',       'GOOD',       60, 12000,  'ADB'),
    ('RVTTI/EEE/LAB1', 'RVTTI/EEE/L1/013', 'Fluke 115 Digital Multimeter', 'Test Equipment','Fluke',  '115',           'EXCELLENT',  30, 22000,  'ADB'),

    # === EEE LAB 2 — PLC & Automation ===
    ('RVTTI/EEE/LAB2', 'RVTTI/EEE/L2/001', 'Siemens S7-1200 PLC Trainer',  'PLC Systems',  'Siemens', 'S7-1200',       'GOOD',      150, 320000, 'WORLD_BANK'),
    ('RVTTI/EEE/LAB2', 'RVTTI/EEE/L2/002', 'Siemens S7-1200 PLC Trainer',  'PLC Systems',  'Siemens', 'S7-1200',       'GOOD',      150, 320000, 'WORLD_BANK'),
    ('RVTTI/EEE/LAB2', 'RVTTI/EEE/L2/003', 'Allen Bradley MicroLogix 1100','PLC Systems',  'Rockwell','ML1100',        'FAIR',      420, 285000, 'WORLD_BANK'),
    ('RVTTI/EEE/LAB2', 'RVTTI/EEE/L2/010', 'Variable Speed Drive 2.2kW',   'Drives',       'ABB',     'ACS355',        'GOOD',      200, 95000,  'ADB'),

    # === MEC WORKSHOP ===
    ('RVTTI/MEC/WS1',  'RVTTI/MEC/W1/001', 'Centre Lathe 1500mm',          'Machine Tools','Weiler',  'E400',          'GOOD',      180, 850000, 'ADB'),
    ('RVTTI/MEC/WS1',  'RVTTI/MEC/W1/002', 'Pillar Drill Press 16-Speed',  'Machine Tools','Taladro', 'PD16',          'FAIR',      400, 145000, 'GOVERNMENT'),
    ('RVTTI/MEC/WS1',  'RVTTI/MEC/W1/003', 'Bench Grinder 200mm',          'Hand Tools',   'DeWalt',  'DW756',         'GOOD',       90, 28000,  'GOVERNMENT'),
    ('RVTTI/MEC/WS2',  'RVTTI/MEC/W2/001', 'MIG Welding Machine 250A',     'Welding',      'Lincoln', 'PowerMIG 256', 'GOOD',       60, 185000, 'ADB'),
    ('RVTTI/MEC/WS2',  'RVTTI/MEC/W2/002', 'Arc Welding Machine 200A',     'Welding',      'Lincoln', 'AC-225',        'POOR',      500, 95000,  'GOVERNMENT'),
    ('RVTTI/MEC/WS2',  'RVTTI/MEC/W2/003', 'Oxy-Acetylene Cutting Set',    'Welding',      'BOC',     'OA250',         'GOOD',      120, 45000,  'GOVERNMENT'),

    # === AUTOMOTIVE ===
    ('RVTTI/AUT/GAR1', 'RVTTI/AUT/G1/001', '4-Post Vehicle Lift 4000kg',   'Lifting',      'BendPak', 'HD-9',          'GOOD',       90, 480000, 'ADB'),
    ('RVTTI/AUT/GAR1', 'RVTTI/AUT/G1/002', 'Launch X431 Diagnostic Tool',  'Diagnostics',  'Launch',  'X431 Pro',      'GOOD',       45, 185000, 'ADB'),
    ('RVTTI/AUT/GAR1', 'RVTTI/AUT/G1/003', 'Wheel Alignment Machine',      'Diagnostics',  'Hunter',  'HawkEye',       'FAIR',      365, 380000, 'WORLD_BANK'),
    ('RVTTI/AUT/GAR2', 'RVTTI/AUT/G2/001', 'Engine Hoist 2000kg',          'Lifting',      'Draper',  'EH2000',        'GOOD',      120, 85000,  'GOVERNMENT'),
    ('RVTTI/AUT/GAR2', 'RVTTI/AUT/G2/002', 'Diesel Injection Tester',      'Diagnostics',  'Bosch',   'EPS200',        'CONDEMNED', 700, 250000, 'ADB'),

    # === HOSPITALITY ===
    ('RVTTI/HOS/KIT1', 'RVTTI/HOS/K1/001', 'Commercial Combi Oven 10-Tray','Kitchen',      'Unox',    'XVC305',        'GOOD',       60, 420000, 'ADB'),
    ('RVTTI/HOS/KIT1', 'RVTTI/HOS/K1/002', 'Hobart 20L Stand Mixer',       'Kitchen',      'Hobart',  'N50',           'GOOD',      120, 185000, 'ADB'),
    ('RVTTI/HOS/KIT1', 'RVTTI/HOS/K1/003', '6-Burner Gas Range',           'Kitchen',      'Lincat',  'SLR6C',         'FAIR',      300, 145000, 'GOVERNMENT'),
    ('RVTTI/HOS/KIT2', 'RVTTI/HOS/K2/001', 'Deck Oven 2-Tray Bakery',      'Kitchen',      'Bongard', 'B4',            'GOOD',       90, 280000, 'ADB'),

    # === FASHION & DESIGN ===
    ('RVTTI/FAD/STU1', 'RVTTI/FAD/S1/001', 'Juki DDL-8700 Industrial Sewing','Sewing Machines','Juki','DDL-8700',     'GOOD',      180, 85000,  'GOVERNMENT'),
    ('RVTTI/FAD/STU1', 'RVTTI/FAD/S1/002', 'Juki DDL-8700 Industrial Sewing','Sewing Machines','Juki','DDL-8700',     'GOOD',      180, 85000,  'GOVERNMENT'),
    ('RVTTI/FAD/STU1', 'RVTTI/FAD/S1/003', 'Brother Overlocker MO-2000D',  'Sewing Machines','Brother','MO-2000D',    'FAIR',      450, 45000,  'GOVERNMENT'),
    ('RVTTI/FAD/STU1', 'RVTTI/FAD/S1/010', 'Cutting Table 3m × 1.2m',      'Furniture',    'Custom',  'CT3M',          'GOOD',     1200, 35000,  'OWN_FUNDS'),
]

# ── Consumables per workshop ──────────────────────────────────
# (workshop_code, name, category, unit, qty, reorder, max_stock, cost_kes, supplier)
CONSUMABLES = [
    # ICT
    ('RVTTI/ICT/LAB1', 'A4 Paper 80gsm',          'STATIONERY',   'reams',   6,   5,  20, 550,    'Office Mart Nakuru'),
    ('RVTTI/ICT/LAB1', 'HP 85A Toner Cartridge',  'ICT',          'pcs',     2,   2,   6, 3200,   'ICT Supplies Kenya'),
    ('RVTTI/ICT/LAB2', 'Cat6 Network Cable',       'ICT',          'metres',  80,  30, 200, 35,   'NetKe Supplies Nakuru'),
    ('RVTTI/ICT/LAB2', 'RJ45 Connectors',          'ICT',          'packs',   5,   3,  15, 450,   'NetKe Supplies Nakuru'),

    # EEE
    ('RVTTI/EEE/LAB1', 'Solder Wire 0.8mm 500g',  'ELECTRONIC',   'rolls',   15,  5,  30, 380,   'Tech Supplies Nakuru'),
    ('RVTTI/EEE/LAB1', 'Resistor Kit (500 pcs)',   'ELECTRONIC',   'kits',    6,   3,  12, 850,   'Tech Supplies Nakuru'),
    ('RVTTI/EEE/LAB1', 'Breadboards',              'ELECTRONIC',   'pcs',     18,  6,  30, 250,   'Tech Supplies Nakuru'),
    ('RVTTI/EEE/LAB1', 'Safety Goggles',           'PPE',          'pairs',   30,  10, 50, 280,   'Safetech Kenya Nakuru'),
    ('RVTTI/EEE/LAB1', 'Electrical Insulation Tape','ELECTRONIC',  'rolls',   20,  8,  40, 85,    'Jumla Electricals'),
    ('RVTTI/EEE/LAB2', '2.5mm² PVC Copper Cable',  'ELECTRONIC',  'metres',  150, 40, 300, 90,   'Jumla Electricals'),
    ('RVTTI/EEE/LAB2', 'MCBs 20A Single Pole',     'ELECTRONIC',   'pcs',     12,  5,  25, 450,   'Jumla Electricals'),

    # Mechanical
    ('RVTTI/MEC/WS1',  'Cutting Oil 5L',            'TRADE',        'litres',  8,   5,  20, 850,   'Industrial Supplies Nakuru'),
    ('RVTTI/MEC/WS1',  'HSS Drill Bits Set 1–13mm', 'TRADE',        'sets',    4,   2,  8,  1200,  'Industrial Supplies Nakuru'),
    ('RVTTI/MEC/WS1',  'Safety Gloves (Heavy Duty)', 'PPE',         'pairs',   25,  10, 40, 450,   'Safetech Kenya Nakuru'),
    ('RVTTI/MEC/WS2',  'Welding Electrodes 3.2mm',  'TRADE',        'kg',      6,   5,  20, 920,   'Weld Pro Kenya'),
    ('RVTTI/MEC/WS2',  'Welding Helmets',            'PPE',          'pcs',     8,   4,  15, 1800,  'Safetech Kenya Nakuru'),
    ('RVTTI/MEC/WS2',  'Oxy-Acetylene Gas (Acetylene)','TRADE',     'cylinders',2,  2,  5,  3500,  'BOC Kenya Ltd'),

    # Automotive
    ('RVTTI/AUT/GAR1', 'Engine Oil 5W-30 20L',      'TRADE',        'jerricans',3, 2,  6,  5500,  'Total Kenya — Nakuru'),
    ('RVTTI/AUT/GAR1', 'Brake Fluid DOT4 500ml',    'TRADE',        'bottles',  4,  3,  10, 550,   'Carparts Kenya'),
    ('RVTTI/AUT/GAR1', 'Shop Rags / Wiping Cloths', 'TRADE',        'kg',       3,  2,  8,  350,   'Local supplier'),
    ('RVTTI/AUT/GAR1', 'Nitrile Gloves (Box 100)',   'PPE',          'boxes',    5,  3,  10, 850,   'Safetech Kenya Nakuru'),
    ('RVTTI/AUT/GAR2', 'Diesel Fuel for Training',   'TRADE',        'litres',   20, 10, 50, 180,   'National Oil Kenya'),

    # Hospitality
    ('RVTTI/HOS/KIT1', 'Cooking Oil 20L',            'FOOD',         'jerricans',3, 2,  6,  3800,  'Bidco Africa — Nakuru'),
    ('RVTTI/HOS/KIT1', 'Flour — Bread (50kg bag)',   'FOOD',         'bags',     2,  2,  5,  3200,  'Unga Group Nakuru'),
    ('RVTTI/HOS/KIT1', 'Disposable Gloves (Box 100)','PPE',          'boxes',    8,  4,  15, 850,   'Safetech Kenya Nakuru'),
    ('RVTTI/HOS/KIT1', 'LPG Gas Cylinder 50kg',      'FOOD',         'cylinders',2, 1,  4,  8500,  'Total Kenya — Nakuru'),
    ('RVTTI/HOS/KIT2', 'Baking Paper Rolls',         'FOOD',         'rolls',    6,  3,  12, 450,   'Office Mart Nakuru'),
    ('RVTTI/HOS/KIT2', 'Instant Dry Yeast 500g',     'FOOD',         'packs',    4,  3,  10, 320,   'Unga Group Nakuru'),

    # Fashion
    ('RVTTI/FAD/STU1', 'Sewing Thread (Assorted)',   'TRADE',        'cones',   12,  5,  25, 180,   'Tex Supplies Nakuru'),
    ('RVTTI/FAD/STU1', 'Fabric Interfacing (10m)',   'TRADE',        'rolls',    4,  3,  10, 550,   'Tex Supplies Nakuru'),
    ('RVTTI/FAD/STU1', 'Sewing Machine Needles',     'TRADE',        'packs',    8,  4,  20, 120,   'Tex Supplies Nakuru'),
    ('RVTTI/FAD/STU1', 'Tailor\'s Chalk',            'TRADE',        'boxes',    3,  2,  8,  95,    'Tex Supplies Nakuru'),

    # Health
    ('RVTTI/HLT/CLN1', 'Latex Exam Gloves (Box 100)','MEDICAL',      'boxes',   10,  5,  20, 1200,  'Medic Africa Nakuru'),
    ('RVTTI/HLT/CLN1', 'Cotton Wool 500g',           'MEDICAL',      'packs',    6,  4,  15, 350,   'Medic Africa Nakuru'),
    ('RVTTI/HLT/CLN1', 'Surgical Spirits 1L',        'MEDICAL',      'bottles',  4,  3,  10, 280,   'Medic Africa Nakuru'),

    # Agriculture
    ('RVTTI/AGR/LAB1', 'Fertiliser DAP 50kg',        'AGRICULTURAL', 'bags',     4,  2,  10, 4800,  'Elgon Kenya — Nakuru'),
    ('RVTTI/AGR/LAB1', 'Fungicide (Ridomil)',         'AGRICULTURAL', 'kg',       2,  1,  5,  1800,  'Elgon Kenya — Nakuru'),
    ('RVTTI/AGR/FARM1','Maize Seeds (2kg)',           'AGRICULTURAL', 'packets',  10, 4,  20, 650,   'Kenya Seed Company'),
]


class Command(BaseCommand):
    help = 'Seed RVTTI workshops, equipment and consumables for all 15+ departments'

    def handle(self, *args, **kwargs):
        today = date.today()
        dept_map = {d.code: d for d in Department.objects.all()}

        if not dept_map:
            self.stdout.write(self.style.ERROR(
                'No departments found. Run seed_programmes first.'
            ))
            return

        self.stdout.write('\n📦 Seeding RVTTI Workshops...')
        workshop_map = {}
        ws_created = 0

        for dept_code, ws_code, name, wtype, cap, location in WORKSHOPS:
            dept = dept_map.get(dept_code)
            if not dept:
                self.stdout.write(f'  ⚠ Dept {dept_code} not found — skipping {ws_code}')
                continue
            ws, created = Workshop.objects.get_or_create(
                code=ws_code,
                defaults={
                    'name': name, 'workshop_type': wtype,
                    'department': dept, 'capacity': cap,
                    'location': location,
                }
            )
            workshop_map[ws_code] = ws
            if created:
                ws_created += 1
                self.stdout.write(f'  ✓ {ws_code} — {name}')

        self.stdout.write(f'\n⚙️  Seeding Equipment ({len(EQUIPMENT)} items)...')
        eq_created = 0

        for ws_code, asset_no, name, cat, make, model, cond, days_since, cost, funding in EQUIPMENT:
            ws = workshop_map.get(ws_code)
            if not ws:
                ws = Workshop.objects.filter(code=ws_code).first()
            if not ws:
                continue

            last_svc = today - timedelta(days=days_since)
            next_svc = last_svc + timedelta(days=180)
            purchase_date = today - timedelta(days=days_since + 300)

            eq_status = 'AVAILABLE'
            if cond == 'CONDEMNED':
                eq_status = 'DECOMMISSIONED'

            eq, created = Equipment.objects.get_or_create(
                asset_number=asset_no,
                defaults={
                    'workshop': ws,
                    'name': name,
                    'category': cat,
                    'make': make,
                    'model_number': model,
                    'condition': cond,
                    'status': eq_status,
                    'purchase_date': purchase_date,
                    'purchase_cost': cost,
                    'funding_source': funding,
                    'last_serviced': last_svc,
                    'next_service_due': next_svc,
                    'service_interval_days': 180,
                }
            )
            if created:
                eq_created += 1

        self.stdout.write(f'  ✓ {eq_created} equipment items created')
        self.stdout.write(f'\n🧴 Seeding Consumables ({len(CONSUMABLES)} items)...')
        con_created = 0

        for ws_code, name, cat, unit, qty, reorder, max_s, cost, supplier in CONSUMABLES:
            ws = workshop_map.get(ws_code) or Workshop.objects.filter(code=ws_code).first()
            if not ws:
                continue
            c, created = Consumable.objects.get_or_create(
                workshop=ws,
                name=name,
                defaults={
                    'category': cat,
                    'unit': unit,
                    'stock_quantity': qty,
                    'reorder_level': reorder,
                    'max_stock': max_s,
                    'unit_cost_kes': cost,
                    'supplier_name': supplier,
                }
            )
            if created:
                con_created += 1

        self.stdout.write(self.style.SUCCESS(
            f'\n✅ RVTTI Workshop seed complete:\n'
            f'   {ws_created} workshops | {eq_created} equipment items | {con_created} consumables\n'
            f'   (covering {len(set(d for d,*_ in WORKSHOPS))} departments)\n'
        ))