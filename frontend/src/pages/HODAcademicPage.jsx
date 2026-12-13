import { useEffect, useState } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import api from '../api';
import HODAdmissions from '../components/HODAdmissions';
import HODTrainers from '../components/HODTrainers';
import TeachingAssignments from '../components/TeachingAssignments';

const card = { background: '#080e1c', border: '1px solid #1e2d40', borderRadius: 16, padding: 20, color: '#e2e8f0', boxSizing: 'border-box' };

export default function HODAcademicPage() {
  const [tab, setTab] = useState('admissions');
  const [dept, setDept] = useState(null);
  const [deptError, setDeptError] = useState('');
  const [setupSaving, setSetupSaving] = useState(false);

  useEffect(() => {
    api.get('/auth/departments/my/')
      .then(response => setDept(response.data))
      .catch(error => setDeptError(error.response?.data?.error || 'Could not load your department.'));
  }, []);

  const navItems = [
    { icon: '⬡', label: 'Dashboard', path: '/dashboard/hod' },
    { icon: '🎓', label: 'Academic', path: '/dashboard/hod/academic' },
    { icon: '📊', label: 'Analytics', path: '/dashboard/hod/analytics' },
    { icon: '📅', label: 'Department Attendance', path: '/dashboard/hod/attendance' },
    { icon: '🏅', label: 'Competency', path: '/dashboard/trainer/competencies' },
  ];

  const tabs = [
    { id: 'admissions', label: '🎓 Courses and Classes' },
    { id: 'staff', label: '👥 Department Trainers' },
    { id: 'trainers', label: '📌 Unit Trainers' },
  ];

  return (
    <DashboardLayout
      navItems={navItems}
      title={`Academic Management${dept ? ` — ${dept.code}` : ''}`}
      subtitle={dept?.name || 'Your department'}
    >
      {dept && (
        <section style={{ ...card, marginBottom: 18, background: 'linear-gradient(135deg, #0b1730 0%, #080e1c 70%)', borderColor: '#203655' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 20, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div>
              <div style={{ color: '#60a5fa', fontSize: 11, fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 7 }}>
                Department overview
              </div>
              <h2 style={{ margin: 0, fontSize: 21 }}>{dept.name}</h2>
              <div style={{ color: '#94a3b8', marginTop: 6, fontSize: 13 }}>{dept.code}</div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(110px, 1fr))', gap: 10, width: 'min(520px, 100%)' }}>
              {[
                ['Students', dept.student_count ?? 0, '#60a5fa'],
                ['Trainers', dept.trainer_count ?? 0, '#34d399'],
                ['Programmes', dept.programmes?.length ?? 0, '#c084fc'],
              ].map(([label, value, color]) => (
                <div key={label} style={{ background: 'rgba(255,255,255,0.035)', border: '1px solid #1b2b42', borderRadius: 12, padding: '13px 14px' }}>
                  <div style={{ color: '#94a3b8', fontSize: 11 }}>{label}</div>
                  <div style={{ color, fontSize: 24, fontWeight: 800, marginTop: 3 }}>{value}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
      {deptError && <div role="alert" style={{ ...card, color: '#f87171' }}>{deptError}</div>}
      {dept && (
        <section style={{ ...card, marginBottom: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <div>
              <h2 style={{ margin: '0 0 4px', fontSize: 17 }}>Department setup checklist</h2>
              <p style={{ margin: 0, color: '#94a3b8', fontSize: 13 }}>Confirm the department structure before accepting applications.</p>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, marginTop: 14 }}>
            {[
              ['courses', 'Courses configured'],
              ['intakes', 'Application intakes open'],
              ['classes', 'Class codes created'],
              ['units', 'CDACC units configured'],
              ['trainers', 'Department trainers assigned'],
              ['modules', 'Modules and phases scheduled'],
            ].map(([key, label]) => (
              <label key={key} style={{ display: 'flex', gap: 8, alignItems: 'center', background: '#0d1526', border: '1px solid #20304a', borderRadius: 10, padding: 12, color: '#cbd5e1', fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={Boolean(dept.setup_checklist?.[key])}
                  onChange={async event => {
                    setSetupSaving(true);
                    const next = { ...(dept.setup_checklist || {}), [key]: event.target.checked };
                    try {
                      const response = await api.patch('/auth/departments/my/', { setup_checklist: next });
                      setDept(response.data);
                    } catch (error) {
                      setDeptError(error.response?.data?.error || 'Could not save the setup checklist.');
                    } finally {
                      setSetupSaving(false);
                    }
                  }}
                  disabled={setupSaving}
                />
                {label}
              </label>
            ))}
          </div>
        </section>
      )}
      <div style={{ display: 'flex', gap: 6, marginBottom: 18, overflowX: 'auto', padding: '5px', background: '#080e1c', border: '1px solid #17283e', borderRadius: 12 }}>
        {tabs.map(item => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            style={{
              minHeight: 42,
              padding: '10px 16px',
              background: tab === item.id ? '#1d4ed8' : 'transparent',
              border: tab === item.id ? '1px solid #3b82f6' : '1px solid transparent',
              borderRadius: 8,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              boxShadow: tab === item.id ? '0 8px 18px rgba(37,99,235,0.18)' : 'none',
              color: tab === item.id ? '#fff' : '#a8c3d9',
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      {tab === 'admissions' && <HODAdmissions />}
      {tab === 'staff' && <HODTrainers />}
      {tab === 'trainers' && <TeachingAssignments />}
    </DashboardLayout>
  );
}
