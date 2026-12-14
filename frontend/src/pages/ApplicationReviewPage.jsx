import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import api from '../api';

const S = {
  card: { background: '#080e1c', border: '1px solid #111e30', borderRadius: 12, padding: 20 },
  title: { margin: '0 0 4px', fontSize: '0.88rem', fontWeight: 700, color: '#fff', fontFamily: "system-ui, sans-serif" },
  tag: (color) => ({ padding: '2px 10px', borderRadius: 4, fontSize: '0.6rem', fontWeight: 700, background: `${color}20`, color }),
  btn: (color) => ({ padding: '9px 20px', borderRadius: 8, border: `1px solid ${color}40`, background: `${color}18`, color, cursor: 'pointer', fontSize: '0.78rem', fontWeight: 600 }),
  btnFill: (color) => ({ padding: '9px 20px', borderRadius: 8, border: 'none', background: color, color: '#fff', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700 }),
  label: { fontSize: '0.6rem', color: '#4a6080', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 3, display: 'block' },
  input: { background: 'rgba(255,255,255,0.04)', border: '1px solid #1e2d40', borderRadius: 8, padding: '10px 14px', color: '#fff', fontSize: '0.83rem', width: '100%', boxSizing: 'border-box' },
  empty: { textAlign: 'center', padding: '50px 20px', color: '#2d4a6e', fontSize: '0.82rem' },
};

const STATUS_COLOR = { PENDING: '#f59e0b', ACTIVE: '#00d4aa', REJECTED: '#ef4444' };

export default function ApplicationReviewPage() {
  const [students, setStudents] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [listError, setListError] = useState('');
  const [filter, setFilter] = useState('PENDING');
  const [actionMsg, setActionMsg] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [showReject, setShowReject] = useState(false);
  const [actioning, setActioning] = useState(false);
  const [confirmAdmission, setConfirmAdmission] = useState('');
  const [classId, setClassId] = useState('');

  const navItems = [
    { icon: '⬡', label: 'Dashboard', path: '/dashboard/registrar' },
    { icon: '📋', label: 'Applications', path: '/dashboard/registrar/applications' },
    { icon: '📝', label: 'CDACC Results', path: '/dashboard/registrar/assessment' },
    { icon: '💰', label: 'Finance', path: '/dashboard/registrar/finance' },
    { icon: '🏆', label: 'Alumni', path: '/dashboard/registrar/alumni' },
  ];

  const load = useCallback(async () => {
    setLoading(true);
    setListError('');
    try {
      const response = await api.get(`/students/applications/?status=${filter}`);
      setStudents(response.data.students || []);
    } catch (error) {
      setStudents([]);
      setListError(error.response?.data?.detail || 'Could not load student applications.');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    setSelected(null);
    load();
  }, [load]);

  const openDetail = async (student) => {
    setSelected(student);
    setActionMsg('');
    setShowReject(false);
    setRejectReason('');
    setConfirmAdmission('');
    setClassId('');
    setDetailLoading(true);
    try {
      const response = await api.get(`/students/applications/${student.id}/`);
      const detail = { ...student, ...response.data };
      setSelected(detail);
      if ((detail.available_classes || []).length === 1) {
        setClassId(String(detail.available_classes[0].id));
      }
    } catch (error) {
      setActionMsg(error.response?.data?.detail || 'Could not load application details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const approve = async () => {
    if (!selected) return;
    if (!classId) {
      setActionMsg('❌ Choose a matching class before approving.');
      return;
    }
    if (!confirmAdmission) {
      setActionMsg('❌ Confirm the student admission number before approving.');
      return;
    }
    if (confirmAdmission !== selected.admission_number) {
      setActionMsg('❌ Admission number confirmation does not match.');
      return;
    }
    setActioning(true);
    try {
      const response = await api.post(`/students/applications/${selected.id}/approve/`, {
        class_id: Number(classId),
        admission_number_confirmation: confirmAdmission,
      });
      setActionMsg(`✅ ${response.data.message}`);
      setSelected(null);
      await load();
    } catch (error) {
      setActionMsg(`❌ ${error.response?.data?.error || 'Could not approve this application.'}`);
    } finally {
      setActioning(false);
    }
  };

  const reject = async () => {
    if (!selected || !rejectReason.trim()) return;
    setActioning(true);
    try {
      const response = await api.post(`/students/applications/${selected.id}/reject/`, { reason: rejectReason.trim() });
      setActionMsg(`✅ ${response.data.message}`);
      setSelected(null);
      await load();
    } catch (error) {
      setActionMsg(`❌ ${error.response?.data?.error || 'Could not reject this application.'}`);
    } finally {
      setActioning(false);
    }
  };

  const message = (text) => (
    <div style={{
      padding: 12,
      borderRadius: 8,
      marginBottom: 16,
      background: text.startsWith('✅') ? 'rgba(0,212,170,0.08)' : 'rgba(239,68,68,0.08)',
      color: text.startsWith('✅') ? '#00d4aa' : '#f87171',
      fontSize: '0.8rem',
    }}>{text}</div>
  );

  if (selected) {
    const classes = selected.available_classes || [];
    return (
      <DashboardLayout navItems={navItems} title="Application Review" subtitle={selected.full_name}>
        <button onClick={() => setSelected(null)} style={{ ...S.btn('#4a6080'), marginBottom: 16 }}>← Back to List</button>
        {actionMsg && message(actionMsg)}
        {detailLoading ? <div style={S.empty}>Loading application details…</div> : (
          <>
            <div style={{ ...S.card, marginBottom: 14, borderTop: `3px solid ${STATUS_COLOR[selected.status] || '#4a6080'}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, marginBottom: 16 }}>
                <div>
                  <div style={{ fontSize: '1rem', fontWeight: 800, color: '#fff', fontFamily: "system-ui, sans-serif" }}>{selected.full_name}</div>
                  <div style={{ fontSize: '0.72rem', color: '#4a6080', marginTop: 3 }}>{selected.email} · {selected.phone || 'No phone number'}</div>
                  <div style={{ fontSize: '0.65rem', color: '#94a3b8', marginTop: 6 }}>Admission No: {selected.admission_number}</div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span style={S.tag(STATUS_COLOR[selected.status] || '#4a6080')}>{selected.status}</span>
                  <span style={S.tag('#3b82f6')}>{selected.programme_code}</span>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(160px,1fr))', gap: 10 }}>
                {[
                  ['Programme', selected.programme],
                  ['Department', selected.department],
                  ['Intake', `${selected.intake_month} ${selected.intake_year}`],
                  ['Applied', new Date(selected.created_at).toLocaleDateString()],
                ].map(([label, value]) => (
                  <div key={label} style={{ padding: '8px 10px', background: 'rgba(255,255,255,0.03)', borderRadius: 6 }}>
                    <div style={{ fontSize: '0.58rem', color: '#4a6080' }}>{label}</div>
                    <div style={{ fontSize: '0.78rem', color: '#e2e8f0', fontWeight: 600, marginTop: 2 }}>{value || '—'}</div>
                  </div>
                ))}
              </div>
              {selected.rejection_reason && (
                <div style={{ marginTop: 14, color: '#f87171', fontSize: '0.78rem' }}>
                  Previous decision: {selected.rejection_reason}
                </div>
              )}
            </div>

            {selected.status === 'PENDING' && (
              <div style={S.card}>
                <div style={S.title}>Review Decision</div>
                <div style={{ fontSize: '0.72rem', color: '#4a6080', marginBottom: 16, marginTop: 4 }}>
                  Choose the matching class before approving this application.
                </div>
                {showReject ? (
                  <div>
                    <label style={S.label} htmlFor="rejection-reason">Reason for rejecting application *</label>
                    <textarea
                      id="rejection-reason"
                      value={rejectReason}
                      onChange={(event) => setRejectReason(event.target.value)}
                      style={{ ...S.input, minHeight: 80, resize: 'vertical', marginBottom: 12 }}
                      placeholder="Enter the reason for rejecting this application."
                    />
                    <div style={{ display: 'flex', gap: 10 }}>
                      <button onClick={reject} disabled={actioning || !rejectReason.trim()} style={S.btnFill('#ef4444')}>
                        {actioning ? 'Processing…' : 'Reject Application'}
                      </button>
                      <button onClick={() => setShowReject(false)} style={S.btn('#4a6080')}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gap: 12 }}>
                    <div>
                      <label style={S.label} htmlFor="class-schedule">Class *</label>
                      <select
                        id="class-schedule"
                        value={classId}
                        onChange={(event) => setClassId(event.target.value)}
                        style={S.input}
                      >
                        <option value="">Select a matching class</option>
                        {classes.map((classGroup) => (
                          <option key={classGroup.id} value={classGroup.id}>
                            {classGroup.class_code}
                          </option>
                        ))}
                      </select>
                      {classes.length === 0 && (
                        <div style={{ color: '#f59e0b', fontSize: '0.72rem', marginTop: 6 }}>
                          No active classes for this programme and intake. Ask the HOD to create one.
                        </div>
                      )}
                    </div>
                    <div>
                      <label style={S.label} htmlFor="confirm-admission">Confirm admission number *</label>
                      <input
                        id="confirm-admission"
                        value={confirmAdmission}
                        onChange={(event) => setConfirmAdmission(event.target.value)}
                        placeholder={`Type ${selected.admission_number} to confirm`}
                        style={S.input}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                      <button
                        onClick={approve}
                        disabled={actioning || !classId || confirmAdmission !== selected.admission_number}
                        style={{ ...S.btnFill('#00d4aa'), opacity: actioning || !classId || confirmAdmission !== selected.admission_number ? 0.55 : 1 }}
                      >
                        {actioning ? 'Processing…' : 'Approve & Assign Class'}
                      </button>
                      <button onClick={() => setShowReject(true)} disabled={actioning} style={S.btn('#ef4444')}>Reject Application</button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {selected.status === 'ACTIVE' && (
              <div style={{ ...S.card, background: 'rgba(0,212,170,0.06)', border: '1px solid rgba(0,212,170,0.25)' }}>
                <div style={{ color: '#00d4aa', fontWeight: 700 }}>✓ This student has been approved and activated.</div>
                {selected.assigned_class && (
                  <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: 8 }}>
                    Assigned class: {selected.assigned_class.class_code}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout navItems={navItems} title="Student Applications" subtitle="Review and approve student registrations">
      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
        {['PENDING', 'ACTIVE', 'REJECTED', 'ALL'].map((status) => (
          <button key={status} onClick={() => setFilter(status)} style={{ ...S.btn(filter === status ? STATUS_COLOR[status] || '#3b82f6' : '#4a6080'), padding: '6px 16px', fontSize: '0.72rem' }}>
            {status === 'PENDING' ? 'Pending Review' : status === 'ACTIVE' ? 'Approved' : status === 'REJECTED' ? 'Rejected' : 'All Applications'}
          </button>
        ))}
      </div>
      {actionMsg && message(actionMsg)}
      {listError && message(`❌ ${listError}`)}
      {loading ? <div style={S.empty}>Loading applications…</div> : students.length === 0 && !listError ? <div style={S.empty}>No {filter.toLowerCase()} applications.</div> : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {students.map((student) => (
            <button
              key={student.id}
              onClick={() => openDetail(student)}
              style={{ ...S.card, cursor: 'pointer', borderLeft: `3px solid ${STATUS_COLOR[student.status] || '#4a6080'}`, padding: '14px 20px', textAlign: 'left', width: '100%' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#fff' }}>{student.full_name}</div>
                  <div style={{ fontSize: '0.7rem', color: '#4a6080', marginTop: 2 }}>{student.email} · {student.programme} · {student.intake_month} {student.intake_year}</div>
                  <div style={{ fontSize: '0.65rem', color: '#2d4a6e', marginTop: 3 }}>Applied: {new Date(student.created_at).toLocaleDateString()}</div>
                </div>
                <span style={S.tag(STATUS_COLOR[student.status] || '#4a6080')}>{student.status}</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
