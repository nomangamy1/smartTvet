import { useState, useEffect, useContext } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { AuthContext } from '../context/AuthContext';
import api from '../api';

const S = {
  card: { background: '#080e1c', border: '1px solid #111e30', borderRadius: 12, padding: 20 },
  title: { margin: '0 0 4px', fontSize: '0.88rem', fontWeight: 700, color: '#fff', fontFamily: "'Syne',sans-serif" },
  tag: (c) => ({ padding: '2px 10px', borderRadius: 4, fontSize: '0.6rem', fontWeight: 700, background: `${c}20`, color: c }),
  btn: (c) => ({ padding: '9px 20px', borderRadius: 8, border: `1px solid ${c}40`, background: `${c}18`, color: c, cursor: 'pointer', fontSize: '0.78rem', fontWeight: 600 }),
  btnFill: (c) => ({ padding: '9px 20px', borderRadius: 8, border: 'none', background: c, color: '#fff', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700 }),
  label: { fontSize: '0.6rem', color: '#4a6080', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 3, display: 'block' },
  inp: { background: 'rgba(255,255,255,0.04)', border: '1px solid #1e2d40', borderRadius: 8, padding: '10px 14px', color: '#fff', fontSize: '0.83rem', width: '100%', boxSizing: 'border-box' },
  empty: { textAlign: 'center', padding: '50px 20px', color: '#2d4a6e', fontSize: '0.82rem' },
};

const STATUS_COLOR = { PENDING: '#f59e0b', ACTIVE: '#00d4aa', REJECTED: '#ef4444', SUSPENDED: '#ef4444' };
const DOC_LABELS = { KCSE_CERT: 'KCSE Certificate', KCPE_CERT: 'KCPE Certificate', BIRTH_CERT: 'Birth Certificate', NATIONAL_ID: 'National ID', GUARDIAN_ID: 'Guardian ID', APPLICATION_LETTER: 'Application Letter', PASSPORT_PHOTO: 'Passport Photo' };

export default function ApplicationReviewPage() {
  const { user } = useContext(AuthContext);
  const [students, setStudents] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('PENDING');
  const [actionMsg, setActionMsg] = useState('');
  const [rejectReason, setReason] = useState('');
  const [showReject, setShowReject] = useState(false);
  const [actioning, setActioning] = useState(false);
  const [confirmAdmission, setConfirmAdmission] = useState('');
  const [fundingSource, setFundingSource] = useState('SELF');

  const navItems = [
    { icon: '⬡', label: 'Dashboard', path: '/dashboard/registrar' },
    { icon: '📋', label: 'Applications', path: '/dashboard/registrar/applications' },
    { icon: '📝', label: 'CDACC Results', path: '/dashboard/registrar/assessment' },
    { icon: '💰', label: 'Finance', path: '/dashboard/registrar/finance' },
    { icon: '🏆', label: 'Alumni', path: '/dashboard/registrar/alumni' },
  ];

  const load = () => {
    setLoading(true);
    api.get(`/students/applications/?status=${filter}`).then(r => setStudents(r.data.students || [])).catch(() => setStudents([])).finally(() => setLoading(false));
  };
  useEffect(() => { load(); setSelected(null); }, [filter]);

  const openDetail = async (student) => {
    setActionMsg(''); setShowReject(false); setReason(''); setConfirmAdmission('');
    try {
      const r = await api.get(`/students/applications/${student.id}/`);
      setSelected({ ...student, ...r.data });
    } catch {
      setSelected(student);
    }
  };

  const approve = async () => {
    if (!selected || confirmAdmission !== selected.admission_number) {
      setActionMsg('❌ Please type the exact admission number before approving.');
      return;
    }
    setActioning(true);
    try {
      const r = await api.post(`/students/applications/${selected.id}/approve/`, { funding_source: fundingSource });
      setActionMsg(`✅ ${r.data.message}`);
      load();
      setSelected(null);
    } catch (e) {
      setActionMsg(`❌ ${e.response?.data?.error || 'Failed.'}`);
    }
    setActioning(false);
  };

  const reject = async () => {
    if (!rejectReason.trim()) return;
    setActioning(true);
    try { const r = await api.post(`/students/applications/${selected.id}/reject/`, { reason: rejectReason }); setActionMsg(`✅ ${r.data.message}`); setShowReject(false); load(); setSelected(null); }
    catch (e) { setActionMsg(`❌ ${e.response?.data?.error || 'Failed.'}`); }
    setActioning(false);
  };

  if (selected) {
    const docs = selected.documents || [];
    const reqTypes = ['KCSE_CERT', 'BIRTH_CERT', 'NATIONAL_ID', 'APPLICATION_LETTER', 'PASSPORT_PHOTO'];
    const docsMissing = reqTypes.filter(t => !docs.find(d => d.document_type === t));
    return (
      <DashboardLayout navItems={navItems} title="Application Review" subtitle={selected.full_name}>
        <button onClick={() => setSelected(null)} style={{ ...S.btn('#4a6080'), marginBottom: 16 }}>← Back to List</button>
        {actionMsg && <div style={{ padding: 12, borderRadius: 8, marginBottom: 16, background: actionMsg.startsWith('✅') ? 'rgba(0,212,170,0.08)' : 'rgba(239,68,68,0.08)', color: actionMsg.startsWith('✅') ? '#00d4aa' : '#f87171', fontSize: '0.8rem' }}>{actionMsg}</div>}
        <div style={{ ...S.card, marginBottom: 14, borderTop: `3px solid ${STATUS_COLOR[selected.status] || '#4a6080'}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16, marginBottom: 16 }}>
            <div>
              <div style={{ fontSize: '1rem', fontWeight: 800, color: '#fff', fontFamily: "'Syne',sans-serif" }}>{selected.full_name}</div>
              <div style={{ fontSize: '0.72rem', color: '#4a6080', marginTop: 3 }}>{selected.email} · {selected.phone}</div>
              <div style={{ fontSize: '0.65rem', color: '#94a3b8', marginTop: 6 }}>Admission No: {selected.admission_number || 'Pending'}</div>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <span style={S.tag(STATUS_COLOR[selected.status] || '#4a6080')}>{selected.status}</span>
              {selected.programme_code && <span style={S.tag('#3b82f6')}>{selected.programme_code}</span>}
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(160px,1fr))', gap: 10 }}>
            {[['Programme', selected.programme || '—'], ['Gender', selected.gender === 'M' ? 'Male' : selected.gender === 'F' ? 'Female' : selected.gender || '—'], ['Date of Birth', selected.date_of_birth || '—'], ['County', selected.county || '—'], ['National ID', selected.national_id || '—'], ['KCSE Grade', selected.kcse_mean_grade || '—'], ['KCSE Year', selected.kcse_year || '—'], ['Intake', selected.intake_month ? `${selected.intake_month} ${selected.intake_year}` : '—']].map(([k, v]) => (
              <div key={k} style={{ padding: '8px 10px', background: 'rgba(255,255,255,0.03)', borderRadius: 6 }}>
                <div style={{ fontSize: '0.58rem', color: '#4a6080' }}>{k}</div>
                <div style={{ fontSize: '0.78rem', color: '#e2e8f0', fontWeight: 600, marginTop: 2 }}>{v}</div>
              </div>
            ))}
          </div>
          {selected.next_of_kin && (
            <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid #111e30' }}>
              <div style={{ fontSize: '0.65rem', color: '#4a6080', fontWeight: 700, marginBottom: 6 }}>NEXT OF KIN</div>
              <div style={{ fontSize: '0.78rem', color: '#94a3b8' }}>{selected.next_of_kin.full_name} ({selected.next_of_kin.relationship}) · {selected.next_of_kin.phone}</div>
            </div>
          )}
        </div>
        <div style={{ ...S.card, marginBottom: 14 }}>
          <div style={{ ...S.title, marginBottom: 14 }}>Uploaded Documents ({docs.length})</div>
          {docsMissing.length > 0 && (
            <div style={{ padding: 10, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 8, marginBottom: 14 }}>
              <div style={{ fontSize: '0.65rem', color: '#ef4444', fontWeight: 700, marginBottom: 4 }}>⚠ MISSING REQUIRED DOCUMENTS</div>
              <div style={{ fontSize: '0.72rem', color: '#f87171' }}>{docsMissing.map(t => DOC_LABELS[t]).join(', ')}</div>
            </div>
          )}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))', gap: 12 }}>
            {docs.map(doc => (
              <div key={doc.id} style={{ border: `1px solid ${doc.status === 'APPROVED' ? '#00d4aa30' : doc.status === 'REJECTED' ? '#ef444430' : '#1e2d40'}`, borderRadius: 10, overflow: 'hidden', background: 'rgba(255,255,255,0.02)' }}>
                <div style={{ height: 120, background: '#0a1220', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
                  {doc.is_image && doc.file_url ? <img src={doc.file_url} alt={doc.document_label} style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'cover' }} /> : (
                    <div style={{ textAlign: 'center' }}><div style={{ fontSize: '2rem' }}>📄</div><div style={{ fontSize: '0.6rem', color: '#4a6080', marginTop: 4 }}>{doc.file_name?.split('.').pop()?.toUpperCase() || 'FILE'}</div></div>
                  )}
                  <span style={{ ...S.tag(doc.status === 'APPROVED' ? '#00d4aa' : doc.status === 'REJECTED' ? '#ef4444' : '#f59e0b'), position: 'absolute', top: 8, right: 8 }}>{doc.status}</span>
                </div>
                <div style={{ padding: 10 }}>
                  <div style={{ fontSize: '0.72rem', fontWeight: 600, color: '#fff', marginBottom: 3 }}>{DOC_LABELS[doc.document_type] || doc.document_label}</div>
                  <div style={{ fontSize: '0.6rem', color: '#4a6080', marginBottom: 8 }}>{doc.file_size ? `${(doc.file_size / 1024).toFixed(0)} KB` : ''}</div>
                  {doc.file_url && <a href={doc.file_url} target='_blank' rel='noopener noreferrer' style={{ fontSize: '0.65rem', color: '#3b82f6', textDecoration: 'none' }}>🔗 View / Download</a>}
                </div>
              </div>
            ))}
            {docsMissing.map(type => (
              <div key={type} style={{ border: '1px dashed #1e2d40', borderRadius: 10, padding: 20, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: 0.5 }}>
                <div style={{ fontSize: '1.5rem' }}>📭</div>
                <div style={{ fontSize: '0.7rem', color: '#4a6080', textAlign: 'center' }}>{DOC_LABELS[type]}</div>
                <span style={S.tag('#ef4444')}>Not Uploaded</span>
              </div>
            ))}
          </div>
        </div>
        {selected.status === 'PENDING' && (
          <div style={S.card}>
            <div style={S.title}>Review Decision</div>
            <div style={{ fontSize: '0.72rem', color: '#4a6080', marginBottom: 16, marginTop: 4 }}>Approve to activate the student or return the application for corrections.</div>
            {showReject ? (
              <div>
                <label style={S.label}>Reason for returning application *</label>
                <textarea value={rejectReason} onChange={e => setReason(e.target.value)} style={{ ...S.inp, minHeight: 80, resize: 'vertical', marginBottom: 12 }} placeholder='e.g. KCSE certificate is unclear. Please resubmit a clearer scan.' />
                <div style={{ display: 'flex', gap: 10 }}>
                  <button onClick={reject} disabled={actioning || !rejectReason.trim()} style={S.btnFill('#ef4444')}>{actioning ? 'Sending...' : '✗ Return for Corrections'}</button>
                  <button onClick={() => setShowReject(false)} style={S.btn('#4a6080')}>Cancel</button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 12 }}>
                <div>
                <div>
                  <label style={S.label}>Funding Source (Financial Sieve)</label>
                  <select value={fundingSource} onChange={e => setFundingSource(e.target.value)} style={{...S.inp, marginBottom: 12, cursor: 'pointer'}}>
                    <option value="SELF">Self-Sponsored (50% Required)</option>
                    <option value="HELB">HELB Funded (20% Required)</option>
                    <option value="HEF">HEF Funded (10% Required)</option>
                  </select>
                </div>
                  <label style={S.label}>Confirm admission number to approve</label>
                  <input
                    value={confirmAdmission}
                    onChange={e => setConfirmAdmission(e.target.value)}
                    placeholder={selected.admission_number || 'Type admission number'}
                    style={S.inp}
                  />
                </div>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  <button onClick={approve} disabled={actioning || confirmAdmission !== selected.admission_number} style={S.btnFill('#00d4aa')}>{actioning ? 'Processing...' : '✓ Approve & Activate Student'}</button>
                  <button onClick={() => setShowReject(true)} style={S.btn('#ef4444')}>✗ Return for Corrections</button>
                </div>
              </div>
            )}
          </div>
        )}
        {selected.status === 'ACTIVE' && (
          <div style={{ ...S.card, background: 'rgba(0,212,170,0.06)', border: '1px solid rgba(0,212,170,0.25)' }}>
            <div style={{ color: '#00d4aa', fontWeight: 700 }}>✓ This student has been approved and activated.</div>
            <div style={{ fontSize: '0.72rem', color: '#4a6080', marginTop: 4 }}>Admission No: {selected.admission_number}</div>
          </div>
        )}
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout navItems={navItems} title="Student Applications" subtitle="Review and approve student registrations">
      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
        {['PENDING', 'ACTIVE', 'ALL'].map(s => (
          <button key={s} onClick={() => setFilter(s)} style={{ ...S.btn(filter === s ? STATUS_COLOR[s] || '#3b82f6' : '#4a6080'), padding: '6px 16px', fontSize: '0.72rem' }}>
            {s === 'PENDING' ? '⏳ Pending Review' : s === 'ACTIVE' ? '✓ Approved' : '📋 All Applications'}
          </button>
        ))}
      </div>
      {actionMsg && <div style={{ padding: 12, borderRadius: 8, marginBottom: 16, background: actionMsg.startsWith('✅') ? 'rgba(0,212,170,0.08)' : 'rgba(239,68,68,0.08)', color: actionMsg.startsWith('✅') ? '#00d4aa' : '#f87171', fontSize: '0.8rem' }}>{actionMsg}</div>}
      {loading ? <div style={S.empty}>Loading applications...</div> : students.length === 0 ? <div style={S.empty}>No {filter.toLowerCase()} applications.</div> : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {students?.map(s => (
            <div key={s.id} onClick={() => openDetail(s)} style={{ ...S.card, cursor: 'pointer', borderLeft: `3px solid ${STATUS_COLOR[s.status] || '#4a6080'}`, padding: '14px 20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#fff' }}>{s.full_name}</div>
                  <div style={{ fontSize: '0.7rem', color: '#4a6080', marginTop: 2 }}>{s.email} · {s.programme || 'No programme'} · {s.intake_month} {s.intake_year}</div>
                  <div style={{ fontSize: '0.65rem', color: '#2d4a6e', marginTop: 3 }}>Applied: {new Date(s.created_at).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  {s.doc_count != null && <span style={{ fontSize: '0.65rem', color: '#4a6080' }}>{s.doc_count} docs</span>}
                  {s.docs_complete === true && <span style={S.tag('#00d4aa')}>✓ Docs OK</span>}
                  {s.docs_complete === false && <span style={S.tag('#f59e0b')}>⚠ Incomplete</span>}
                  <span style={S.tag(STATUS_COLOR[s.status] || '#4a6080')}>{s.status}</span>
                  <span style={{ color: '#3b82f6', fontSize: '0.75rem' }}>View →</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
