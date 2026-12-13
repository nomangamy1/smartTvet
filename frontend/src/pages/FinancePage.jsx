/**
 * FinancePage.jsx — SmartTVET Module 5
 *
 * Role-aware rendering:
 *   STUDENT          → Own balance, statement, receipts
 *   FINANCE_OFFICER  → Record payments, manage all ledgers, HELB, waivers, M-Pesa logs
 *   REGISTRAR        → Read-only view of all ledgers and payments
 *   PRINCIPAL        → Everything + waiver authorisation + collection reports
 */
import { useState, useEffect, useRef } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import AIAdvisor from '../components/AIAdvisor';
import { useAuth } from '../context/AuthContext';
import api from '../api';

// ── Style tokens ──────────────────────────────────────────────
const S = {
  card:  { background:'#080e1c', border:'1px solid #111e30', borderRadius:12, padding:20 },
  title: { margin:'0 0 16px', fontSize:'0.88rem', fontWeight:700, color:'#fff', fontFamily:"system-ui, sans-serif" },
  inp:   { background:'rgba(255,255,255,0.04)', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%', boxSizing:'border-box', fontFamily:"system-ui, sans-serif" },
  sel:   { background:'#080e1c', border:'1px solid #1e2d40', borderRadius:8, padding:'10px 14px', color:'#fff', fontSize:'0.83rem', width:'100%', fontFamily:"system-ui, sans-serif" },
  btn:   (c='#3b82f6') => ({ padding:'9px 22px', borderRadius:8, border:`1px solid ${c}40`, background:`${c}18`, color:c, cursor:'pointer', fontSize:'0.78rem', fontWeight:600, fontFamily:"system-ui, sans-serif" }),
  tag:   (c) => ({ padding:'2px 10px', borderRadius:4, fontSize:'0.62rem', fontWeight:700, background:`${c}20`, color:c }),
  empty: { textAlign:'center', padding:'50px 20px', color:'#2d4a6e', fontSize:'0.82rem' },
  label: { fontSize:'0.62rem', color:'#4a6080', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:4, display:'block' },
  val:   { fontSize:'0.88rem', color:'#fff', fontWeight:600 },
};

const STATUS_COLOR = { CLEAR:'#00d4aa', OWING:'#f59e0b', DEFAULTER:'#ef4444', SUSPENDED:'#ef4444', WAIVED:'#a78bfa', SPONSORSHIP:'#3b82f6' };
const METHOD_COLOR = { MPESA_PAYBILL:'#00d4aa', BANK_TRANSFER:'#3b82f6', CHEQUE:'#a78bfa', CASH:'#f59e0b', COUNTY_BURSARY:'#34d399', EMPLOYER_SPONSORSHIP:'#60a5fa', HELB:'#f472b6' };
const ENTRY_COLOR  = { INVOICE:'#ef4444', PENALTY:'#f87171', PAYMENT:'#00d4aa', WAIVER:'#a78bfa', BURSARY:'#a78bfa', HELB:'#f472b6', REFUND:'#34d399', SPONSORSHIP:'#60a5fa', ADJUSTMENT:'#f59e0b' };
const WAIVER_STATUS_COLOR = { PENDING:'#f59e0b', APPROVED:'#3b82f6', REJECTED:'#ef4444', APPLIED:'#00d4aa' };

export default function FinancePage() {
  const { user } = useAuth();
  const role = user?.role;

  if (role === 'STUDENT')                              return <StudentView />;
  if (role === 'FINANCE_OFFICER')                      return <FinanceOfficerView />;
  if (role === 'REGISTRAR')                            return <RegistrarView />;
  if (['PRINCIPAL','DEPUTY_PRINCIPAL'].includes(role)) return <PrincipalView />;
  return <div style={{ padding:40, color:'#4a6080' }}>Finance access not configured for your role.</div>;
}

// ─────────────────────────────────────────────────────────────
// STUDENT VIEW — balance + statement + receipts
// ─────────────────────────────────────────────────────────────
function StudentView() {
  const { user } = useAuth();
  const [ledger, setLedger]     = useState(null);
  const [receipts, setReceipts] = useState([]);
  const [tab, setTab]           = useState('balance');
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');

  useEffect(() => {
    Promise.all([
      api.get('/finance/my-ledger/'),
      api.get('/finance/receipts/'),
    ]).then(([l, r]) => {
      setLedger(l.data);
      setReceipts(r.data);
    }).catch(() => setError('Could not load fee information. Contact the Finance Office.'))
      .finally(() => setLoading(false));
  }, []);

  const navItems = [
    { icon:'⬡', label:'Dashboard',   path:'/dashboard/student' },
    { icon:'💰', label:'Finance',     path:'/dashboard/student/finance' },
    { icon:'📅', label:'Timetable',   path:'/dashboard/timetable' },
    { icon:'✅', label:'Attendance',  path:'/dashboard/student/attendance' },
  ];

  const tabs = [
    { id:'balance',   label:'💰 My Balance' },
    { id:'statement', label:'📋 Statement' },
    { id:'receipts',  label:`🧾 Receipts (${receipts.length})` },
  ];

  return (
    <DashboardLayout navItems={navItems} title="My Fees" subtitle={ledger ? `${ledger.programme_name} · ${ledger.intake_label}` : ''}>
      {loading ? <div style={S.empty}>Loading fee information...</div> : error ? (
        <div style={{ ...S.card, borderColor:'#ef444430', color:'#f87171', textAlign:'center', padding:30 }}>{error}</div>
      ) : (
        <>
          {/* Balance hero */}
          {ledger && (
            <div style={{ ...S.card, marginBottom:20, borderTop:`3px solid ${STATUS_COLOR[ledger.status]}` }}>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', flexWrap:'wrap', gap:16 }}>
                <div>
                  <div style={{ fontSize:'0.7rem', color:'#4a6080', marginBottom:6 }}>Outstanding Balance</div>
                  <div style={{ fontSize:'2.4rem', fontWeight:800, color: parseFloat(ledger.balance) <= 0 ? '#00d4aa':'#f59e0b', fontFamily:"system-ui, sans-serif", lineHeight:1 }}>
                    {ledger.balance_display}
                  </div>
                  <span style={{ ...S.tag(STATUS_COLOR[ledger.status]), marginTop:10, display:'inline-block' }}>{ledger.status_display}</span>
                </div>
                <div style={{ display:'flex', gap:24 }}>
                  {[['Total Charged', ledger.total_charged,'#ef4444'],['Total Paid', ledger.total_paid,'#00d4aa'],['Total Waived', ledger.total_waived,'#a78bfa']].map(([k,v,c]) => (
                    <div key={k} style={{ textAlign:'right' }}>
                      <div style={{ fontSize:'0.6rem', color:'#4a6080', marginBottom:4 }}>{k}</div>
                      <div style={{ fontSize:'1rem', fontWeight:700, color:c, fontFamily:"system-ui, sans-serif" }}>KES {parseFloat(v).toLocaleString()}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── AI Finance Advisor — always visible ── */}
          {ledger && (
            <div style={{ marginBottom: 20 }}>
              <AIAdvisor
                context="finance"
                data={ledger}
                studentName={user?.first_name}
                role="student"
              />
            </div>
          )}

          <TabBar tabs={tabs} active={tab} setActive={setTab} />

          {tab === 'balance' && ledger && (
            <div style={{ ...S.card }}>
              <div style={S.title}>Fee Breakdown</div>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(240px,1fr))', gap:12 }}>
                {ledger.entries?.filter(e => e.entry_type === 'INVOICE').map((e, i) => (
                  <div key={i} style={{ background:'rgba(239,68,68,0.06)', border:'1px solid rgba(239,68,68,0.15)', borderRadius:8, padding:'12px 14px' }}>
                    <div style={{ fontSize:'0.75rem', color:'#e2e8f0', fontWeight:600 }}>{e.description}</div>
                    <div style={{ fontSize:'1.1rem', fontWeight:700, color:'#ef4444', fontFamily:"system-ui, sans-serif", marginTop:4 }}>KES {parseFloat(e.amount).toLocaleString()}</div>
                    <div style={{ fontSize:'0.62rem', color:'#4a6080', marginTop:4 }}>{new Date(e.created_at).toLocaleDateString('en-KE')}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'statement' && ledger && (
            <div style={S.card}>
              <div style={S.title}>Account Statement</div>
              <div style={{ overflowX:'auto' }}>
                <table style={{ width:'100%', borderCollapse:'collapse', fontSize:'0.78rem' }}>
                  <thead>
                    <tr style={{ borderBottom:'1px solid #1e2d40' }}>
                      {['Date','Description','Reference','Type','Amount','Balance'].map(h => (
                        <th key={h} style={{ padding:'8px 12px', textAlign:'left', color:'#4a6080', fontWeight:600, fontSize:'0.65rem', textTransform:'uppercase' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.entries?.map((e, i) => {
                      const isCredit = ['PAYMENT','WAIVER','BURSARY','HELB','REFUND','SPONSORSHIP'].includes(e.entry_type);
                      return (
                        <tr key={i} style={{ borderBottom:'1px solid #0a1220' }}>
                          <td style={{ padding:'8px 12px', color:'#4a6080' }}>{new Date(e.created_at).toLocaleDateString('en-KE')}</td>
                          <td style={{ padding:'8px 12px', color:'#e2e8f0' }}>{e.description}</td>
                          <td style={{ padding:'8px 12px', color:'#4a6080', fontFamily:'monospace', fontSize:'0.7rem' }}>{e.reference || '—'}</td>
                          <td style={{ padding:'8px 12px' }}><span style={S.tag(ENTRY_COLOR[e.entry_type]||'#4a6080')}>{e.entry_type_display}</span></td>
                          <td style={{ padding:'8px 12px', color: isCredit?'#00d4aa':'#ef4444', fontWeight:600 }}>
                            {isCredit ? '+' : '-'} KES {parseFloat(e.amount).toLocaleString()}
                          </td>
                          <td style={{ padding:'8px 12px', color:'#fff', fontWeight:600 }}>KES {parseFloat(e.balance_after).toLocaleString()}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'receipts' && (
            <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
              {receipts.length === 0 && <div style={S.empty}>No receipts yet.</div>}
              {receipts.map(r => (
                <ReceiptCard key={r.id} receipt={r} />
              ))}
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
}

// ─────────────────────────────────────────────────────────────
// FINANCE OFFICER VIEW
// ─────────────────────────────────────────────────────────────
function FinanceOfficerView() {
  const [tab, setTab] = useState('ledgers');

  const navItems = [
    { icon:'⬡', label:'Dashboard',  path:'/dashboard/finance' },
    { icon:'💰', label:'Finance',    path:'/dashboard/finance/finance' },
    { icon:'👥', label:'Students',   path:'/dashboard/finance/students' },
  ];

  const tabs = [
    { id:'ledgers',  label:'📒 All Ledgers' },
    { id:'payments', label:'💳 Record Payment' },
    { id:'helb',     label:'🎓 HELB' },
    { id:'waivers',  label:'🏷️ Waivers' },
    { id:'mpesa',    label:'📱 M-Pesa Logs' },
  ];

  return (
    <DashboardLayout navItems={navItems} title="Finance Office" subtitle="Fee Management">
      <TabBar tabs={tabs} active={tab} setActive={setTab} />
      {tab === 'ledgers'  && <LedgerListView />}
      {tab === 'payments' && <RecordPaymentView />}
      {tab === 'helb'     && <HELBView />}
      {tab === 'waivers'  && <WaiversView showAuthorise={false} />}
      {tab === 'mpesa'    && <MpesaLogsView />}
    </DashboardLayout>
  );
}

// ─────────────────────────────────────────────────────────────
// REGISTRAR VIEW — read-only
// ─────────────────────────────────────────────────────────────
function RegistrarView() {
  const navItems = [
    { icon:'⬡', label:'Dashboard', path:'/dashboard/registrar' },
    { icon:'💰', label:'Finance',   path:'/dashboard/registrar/finance' },
  ];
  return (
    <DashboardLayout navItems={navItems} title="Fee Records" subtitle="Read-only view">
      <LedgerListView readOnly />
    </DashboardLayout>
  );
}

// ─────────────────────────────────────────────────────────────
// PRINCIPAL VIEW — full + reports + waiver authorisation
// ─────────────────────────────────────────────────────────────
function PrincipalView() {
  const [tab, setTab] = useState('reports');

  const navItems = [
    { icon:'⬡', label:'Dashboard',  path:'/dashboard/principal' },
    { icon:'💰', label:'Finance',    path:'/dashboard/principal/finance' },
    { icon:'👥', label:'Students',   path:'/dashboard/principal/students' },
  ];

  const tabs = [
    { id:'reports',   label:'📊 Collection Reports' },
    { id:'ledgers',   label:'📒 All Ledgers' },
    { id:'waivers',   label:'🏷️ Authorise Waivers' },
    { id:'defaulters',label:'⚠️ Defaulters' },
  ];

  return (
    <DashboardLayout navItems={navItems} title="Finance Dashboard" subtitle="Institution-wide">
      <TabBar tabs={tabs} active={tab} setActive={setTab} />
      {tab === 'reports'    && <CollectionReportsView />}
      {tab === 'ledgers'    && <LedgerListView />}
      {tab === 'waivers'    && <WaiversView showAuthorise />}
      {tab === 'defaulters' && <DefaultersView />}
    </DashboardLayout>
  );
}

// ─────────────────────────────────────────────────────────────
// Shared sub-components
// ─────────────────────────────────────────────────────────────

function LedgerListView({ readOnly = false }) {
  const [ledgers, setLedgers]   = useState([]);
  const [search, setSearch]     = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading]   = useState(true);
  const [selected, setSelected] = useState(null);

  const load = () => {
    const params = new URLSearchParams();
    if (search)       params.append('search', search);
    if (statusFilter) params.append('status', statusFilter);
    setLoading(true);
    api.get(`/finance/ledgers/?${params}`).then(r => setLedgers(r.data)).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [search, statusFilter]);

  if (selected) return <LedgerDetailView ledger={selected} onBack={() => { setSelected(null); load(); }} readOnly={readOnly} />;

  return (
    <div>
      <div style={{ display:'flex', gap:10, marginBottom:16, flexWrap:'wrap' }}>
        <input value={search} onChange={e => setSearch(e.target.value)} style={{ ...S.inp, maxWidth:240 }} placeholder="Search name / admission no..." />
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ ...S.sel, maxWidth:160 }}>
          <option value=''>All Statuses</option>
          {['CLEAR','OWING','DEFAULTER','SUSPENDED'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {loading ? <div style={S.empty}>Loading ledgers...</div> : (
        <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
          {ledgers.length === 0 && <div style={S.empty}>No ledgers found.</div>}
          {ledgers.map(l => (
            <div key={l.id} onClick={() => setSelected(l)}
              style={{ ...S.card, display:'flex', justifyContent:'space-between', alignItems:'center', cursor:'pointer', padding:'12px 20px', borderLeft:`3px solid ${STATUS_COLOR[l.status]}` }}>
              <div>
                <div style={{ fontSize:'0.85rem', color:'#fff', fontWeight:600 }}>{l.student_name}</div>
                <div style={{ fontSize:'0.68rem', color:'#4a6080' }}>{l.admission_number} · {l.programme_name}</div>
              </div>
              <div style={{ display:'flex', gap:16, alignItems:'center' }}>
                <div style={{ textAlign:'right' }}>
                  <div style={{ fontSize:'0.62rem', color:'#4a6080' }}>Balance</div>
                  <div style={{ fontSize:'0.95rem', fontWeight:700, color: parseFloat(l.balance)<=0?'#00d4aa':'#f59e0b', fontFamily:"system-ui, sans-serif" }}>{l.balance_display}</div>
                </div>
                <span style={S.tag(STATUS_COLOR[l.status])}>{l.status_display}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function LedgerDetailView({ ledger: initial, onBack, readOnly }) {
  const [ledger, setLedger]     = useState(initial);
  const [activating, setActiv]  = useState(false);
  const [msg, setMsg]           = useState('');

  const activate = async () => {
    setActiv(true);
    try {
      const r = await api.post(`/finance/ledgers/${ledger.id}/activate/`, { notes: 'Activated by Finance Officer' });
      setMsg(`✅ ${r.data.message} — Admission No: ${r.data.admission_number}`);
      const updated = await api.get(`/finance/ledgers/${ledger.id}/`);
      setLedger(updated.data);
    } catch(e) {
      setMsg(`❌ ${e.response?.data?.error || 'Activation failed'}`);
    }
    setActiv(false);
  };

  const creditTypes = ['PAYMENT','WAIVER','BURSARY','HELB','REFUND','SPONSORSHIP'];

  return (
    <div>
      <button onClick={onBack} style={{ ...S.btn('#4a6080'), marginBottom:16 }}>← Back</button>

      {msg && <div style={{ ...S.card, marginBottom:16, color: msg.startsWith('✅')?'#00d4aa':'#f87171', borderColor: msg.startsWith('✅')?'#00d4aa30':'#ef444430' }}>{msg}</div>}

      {/* Header */}
      <div style={{ ...S.card, marginBottom:14, borderTop:`3px solid ${STATUS_COLOR[ledger.status]}` }}>
        <div style={{ display:'flex', justifyContent:'space-between', flexWrap:'wrap', gap:16 }}>
          <div>
            <div style={{ fontSize:'1rem', color:'#fff', fontWeight:700 }}>{ledger.student_name}</div>
            <div style={{ fontSize:'0.72rem', color:'#4a6080', marginTop:2 }}>{ledger.admission_number || '⏳ Pending activation'} · {ledger.programme_name}</div>
            <span style={{ ...S.tag(STATUS_COLOR[ledger.status]), marginTop:10, display:'inline-block' }}>{ledger.status_display}</span>
          </div>
          <div style={{ display:'flex', gap:20, alignItems:'center' }}>
            {[['Charged','total_charged','#ef4444'],['Paid','total_paid','#00d4aa'],['Waived','total_waived','#a78bfa']].map(([k,f,c]) => (
              <div key={k} style={{ textAlign:'center' }}>
                <div style={{ fontSize:'0.6rem', color:'#4a6080', marginBottom:2 }}>{k}</div>
                <div style={{ fontSize:'0.95rem', fontWeight:700, color:c, fontFamily:"system-ui, sans-serif" }}>KES {parseFloat(ledger[f]).toLocaleString()}</div>
              </div>
            ))}
            <div style={{ textAlign:'center' }}>
              <div style={{ fontSize:'0.6rem', color:'#4a6080', marginBottom:2 }}>Balance</div>
              <div style={{ fontSize:'1.2rem', fontWeight:800, color: parseFloat(ledger.balance)<=0?'#00d4aa':'#f59e0b', fontFamily:"system-ui, sans-serif" }}>{ledger.balance_display}</div>
            </div>
          </div>
        </div>

        {!readOnly && !ledger.admission_number && (
          <div style={{ marginTop:16, paddingTop:16, borderTop:'1px solid #111e30' }}>
            <button onClick={activate} disabled={activating} style={S.btn('#00d4aa')}>
              {activating ? 'Activating...' : '✓ Activate Student & Generate Admission Number'}
            </button>
            <span style={{ fontSize:'0.65rem', color:'#4a6080', marginLeft:12 }}>Confirm registration payment has been received before activating</span>
          </div>
        )}
      </div>

      {/* Statement */}
      <div style={S.card}>
        <div style={S.title}>Full Statement</div>
        <div style={{ overflowX:'auto' }}>
          <table style={{ width:'100%', borderCollapse:'collapse', fontSize:'0.78rem' }}>
            <thead>
              <tr style={{ borderBottom:'1px solid #1e2d40' }}>
                {['Date','Type','Description','Reference','Amount','Balance','Recorded By'].map(h => (
                  <th key={h} style={{ padding:'8px 12px', textAlign:'left', color:'#4a6080', fontSize:'0.62rem', textTransform:'uppercase' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ledger.entries?.map((e, i) => {
                const isCredit = creditTypes.includes(e.entry_type);
                return (
                  <tr key={i} style={{ borderBottom:'1px solid #0a1220' }}>
                    <td style={{ padding:'8px 12px', color:'#4a6080' }}>{new Date(e.created_at).toLocaleDateString('en-KE')}</td>
                    <td style={{ padding:'8px 12px' }}><span style={S.tag(ENTRY_COLOR[e.entry_type]||'#4a6080')}>{e.entry_type_display}</span></td>
                    <td style={{ padding:'8px 12px', color:'#e2e8f0' }}>{e.description}</td>
                    <td style={{ padding:'8px 12px', color:'#4a6080', fontFamily:'monospace', fontSize:'0.68rem' }}>{e.reference || '—'}</td>
                    <td style={{ padding:'8px 12px', color:isCredit?'#00d4aa':'#ef4444', fontWeight:600 }}>
                      {isCredit ? '+' : '-'} {parseFloat(e.amount).toLocaleString()}
                    </td>
                    <td style={{ padding:'8px 12px', color:'#fff', fontWeight:600 }}>KES {parseFloat(e.balance_after).toLocaleString()}</td>
                    <td style={{ padding:'8px 12px', color:'#4a6080', fontSize:'0.65rem' }}>{e.created_by_name || 'System'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function RecordPaymentView() {
  const [ledgers, setLedgers]   = useState([]);
  const [form, setForm]         = useState({ ledger:'', payment_method:'MPESA_PAYBILL', amount:'', payment_date: new Date().toISOString().split('T')[0], mpesa_code:'', mpesa_phone:'', bank_name:'', bank_slip_number:'', cheque_number:'', sponsor_name:'', sponsor_ref:'', notes:'' });
  const [result, setResult]     = useState(null);
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);

  useEffect(() => { api.get('/finance/ledgers/').then(r => setLedgers(r.data)); }, []);

  const set = (k, v) => setForm(f => ({...f, [k]: v}));

  const submit = async () => {
    if (!form.ledger || !form.amount) { setError('Please select a student and enter an amount.'); return; }
    setLoading(true); setError(''); setResult(null);
    try {
      const r = await api.post('/finance/payments/record/', form);
      setResult(r.data);
      setForm(f => ({...f, amount:'', mpesa_code:'', mpesa_phone:'', bank_slip_number:'', cheque_number:'', sponsor_ref:'', notes:''}));
    } catch(e) {
      setError(e.response?.data ? JSON.stringify(e.response.data) : 'Payment recording failed.');
    }
    setLoading(false);
  };

  const isMpesa = form.payment_method === 'MPESA_PAYBILL';
  const isBank  = ['BANK_TRANSFER','CHEQUE'].includes(form.payment_method);
  const isSpons = ['COUNTY_BURSARY','EMPLOYER_SPONSORSHIP'].includes(form.payment_method);

  return (
    <div style={{ maxWidth:680 }}>
      <div style={S.card}>
        <div style={S.title}>Record Payment</div>

        {result && (
          <div style={{ background:'rgba(0,212,170,0.08)', border:'1px solid #00d4aa40', borderRadius:8, padding:16, marginBottom:20 }}>
            <div style={{ fontSize:'0.9rem', color:'#00d4aa', fontWeight:700, marginBottom:8 }}>✅ Payment Recorded</div>
            <div style={{ fontSize:'0.8rem', color:'#94a3b8' }}>Receipt: <strong style={{ color:'#fff' }}>{result.receipt_number}</strong></div>
            <div style={{ fontSize:'0.8rem', color:'#94a3b8' }}>Amount: <strong style={{ color:'#00d4aa' }}>KES {parseFloat(result.amount_paid).toLocaleString()}</strong></div>
            <div style={{ fontSize:'0.8rem', color:'#94a3b8' }}>New Balance: <strong style={{ color: result.balance_after <= 0 ? '#00d4aa':'#f59e0b' }}>KES {parseFloat(result.balance_after).toLocaleString()}</strong></div>
          </div>
        )}

        {error && <div style={{ background:'rgba(239,68,68,0.08)', border:'1px solid #ef444440', borderRadius:8, padding:12, marginBottom:16, color:'#f87171', fontSize:'0.78rem' }}>{error}</div>}

        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
          <div style={{ gridColumn:'1/-1' }}>
            <label style={S.label}>Student</label>
            <select value={form.ledger} onChange={e => set('ledger', e.target.value)} style={S.sel}>
              <option value=''>Select student...</option>
              {ledgers.map(l => <option key={l.id} value={l.id}>{l.student_name} ({l.admission_number || 'PENDING'}) — Bal: {l.balance_display}</option>)}
            </select>
          </div>

          <div>
            <label style={S.label}>Payment Method</label>
            <select value={form.payment_method} onChange={e => set('payment_method', e.target.value)} style={S.sel}>
              {[['MPESA_PAYBILL','M-Pesa Paybill'],['BANK_TRANSFER','Bank Transfer'],['CHEQUE','Cheque'],['CASH','Cash'],['COUNTY_BURSARY','County Bursary'],['EMPLOYER_SPONSORSHIP','Employer Sponsorship'],['HELB','HELB Disbursement']].map(([v,l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>

          <div>
            <label style={S.label}>Amount (KES)</label>
            <input type='number' value={form.amount} onChange={e => set('amount', e.target.value)} style={S.inp} placeholder='0.00' />
          </div>

          <div>
            <label style={S.label}>Payment Date</label>
            <input type='date' value={form.payment_date} onChange={e => set('payment_date', e.target.value)} style={S.inp} />
          </div>

          {isMpesa && <>
            <div>
              <label style={S.label}>M-Pesa Code</label>
              <input value={form.mpesa_code} onChange={e => set('mpesa_code', e.target.value.toUpperCase())} style={S.inp} placeholder='e.g. QGH7KL2XYZ' />
            </div>
            <div>
              <label style={S.label}>M-Pesa Phone</label>
              <input value={form.mpesa_phone} onChange={e => set('mpesa_phone', e.target.value)} style={S.inp} placeholder='07XX XXX XXX' />
            </div>
          </>}

          {isBank && <>
            <div>
              <label style={S.label}>Bank Name</label>
              <input value={form.bank_name} onChange={e => set('bank_name', e.target.value)} style={S.inp} placeholder='e.g. KCB Eldoret' />
            </div>
            <div>
              <label style={S.label}>{form.payment_method === 'CHEQUE' ? 'Cheque Number' : 'Deposit Slip Number'}</label>
              <input value={form.payment_method==='CHEQUE'?form.cheque_number:form.bank_slip_number}
                onChange={e => set(form.payment_method==='CHEQUE'?'cheque_number':'bank_slip_number', e.target.value)}
                style={S.inp} placeholder='Reference number' />
            </div>
          </>}

          {isSpons && <>
            <div>
              <label style={S.label}>Sponsor Name</label>
              <input value={form.sponsor_name} onChange={e => set('sponsor_name', e.target.value)} style={S.inp} placeholder='e.g. Uasin Gishu County' />
            </div>
            <div>
              <label style={S.label}>Sponsor Reference</label>
              <input value={form.sponsor_ref} onChange={e => set('sponsor_ref', e.target.value)} style={S.inp} placeholder='LPO / letter reference' />
            </div>
          </>}

          <div style={{ gridColumn:'1/-1' }}>
            <label style={S.label}>Notes (optional)</label>
            <input value={form.notes} onChange={e => set('notes', e.target.value)} style={S.inp} placeholder='Any additional notes...' />
          </div>
        </div>

        <button onClick={submit} disabled={loading} style={{ ...S.btn('#00d4aa'), marginTop:20, padding:'11px 30px' }}>
          {loading ? 'Recording...' : '✓ Record Payment & Issue Receipt'}
        </button>
      </div>
    </div>
  );
}

function HELBView() {
  const [records, setRecords]   = useState([]);
  const [loading, setLoading]   = useState(true);
  const [disbForm, setDisbForm] = useState({ helb_id: null, amount:'', date: new Date().toISOString().split('T')[0], batch_ref:'' });
  const [msg, setMsg]           = useState('');

  useEffect(() => {
    api.get('/finance/helb/').then(r => setRecords(r.data)).finally(() => setLoading(false));
  }, []);

  const disburse = async () => {
    if (!disbForm.helb_id || !disbForm.amount) return;
    try {
      const r = await api.post(`/finance/helb/${disbForm.helb_id}/disburse/`, {
        amount: disbForm.amount,
        disbursement_date: disbForm.date,
        helb_batch_ref: disbForm.batch_ref,
      });
      setMsg(`✅ ${r.data.message}`);
      const updated = await api.get('/finance/helb/');
      setRecords(updated.data);
      setDisbForm(f => ({...f, helb_id:null, amount:'', batch_ref:''}));
    } catch(e) { setMsg('❌ Disbursement failed'); }
  };

  const statusColor = { APPLIED:'#f59e0b', PROCESSING:'#3b82f6', APPROVED:'#a78bfa', PARTIAL:'#f472b6', DISBURSED:'#00d4aa', REJECTED:'#ef4444', DEFERRED:'#4a6080' };

  return (
    <div>
      {msg && <div style={{ ...S.card, marginBottom:14, color: msg.startsWith('✅')?'#00d4aa':'#f87171', padding:'12px 16px' }}>{msg}</div>}
      <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
        {loading ? <div style={S.empty}>Loading HELB records...</div> : records.length === 0 ? <div style={S.empty}>No HELB records yet.</div> : records.map(r => (
          <div key={r.id} style={{ ...S.card, borderLeft:`3px solid ${statusColor[r.status]}` }}>
            <div style={{ display:'flex', justifyContent:'space-between', marginBottom:10, flexWrap:'wrap', gap:10 }}>
              <div>
                <div style={{ fontSize:'0.85rem', color:'#fff', fontWeight:600 }}>{r.student_name}</div>
                <div style={{ fontSize:'0.68rem', color:'#4a6080' }}>{r.admission_number} · {r.academic_year} · HELB Ref: {r.helb_ref_number || '—'}</div>
              </div>
              <span style={S.tag(statusColor[r.status])}>{r.status_display}</span>
            </div>
            <div style={{ display:'flex', gap:20, marginBottom:10 }}>
              {[['Applied', r.applied_amount],['Approved', r.approved_amount],['Disbursed', r.total_disbursed],['Pending', r.pending_disbursement]].map(([k,v]) => (
                <div key={k}><div style={{ fontSize:'0.58rem', color:'#4a6080' }}>{k}</div><div style={{ fontSize:'0.82rem', fontWeight:600, color:'#e2e8f0' }}>KES {parseFloat(v||0).toLocaleString()}</div></div>
              ))}
            </div>
            {r.status !== 'REJECTED' && parseFloat(r.pending_disbursement) > 0 && (
              disbForm.helb_id === r.id ? (
                <div style={{ display:'flex', gap:10, flexWrap:'wrap', marginTop:8 }}>
                  <input type='number' value={disbForm.amount} onChange={e => setDisbForm(f=>({...f, amount:e.target.value}))} style={{ ...S.inp, maxWidth:140 }} placeholder='Amount KES' />
                  <input type='date' value={disbForm.date} onChange={e => setDisbForm(f=>({...f, date:e.target.value}))} style={{ ...S.inp, maxWidth:140 }} />
                  <input value={disbForm.batch_ref} onChange={e => setDisbForm(f=>({...f, batch_ref:e.target.value}))} style={{ ...S.inp, maxWidth:160 }} placeholder='Batch ref (optional)' />
                  <button onClick={disburse} style={S.btn('#f472b6')}>✓ Record Disbursement</button>
                  <button onClick={() => setDisbForm(f=>({...f,helb_id:null}))} style={S.btn('#4a6080')}>Cancel</button>
                </div>
              ) : (
                <button onClick={() => setDisbForm(f=>({...f, helb_id:r.id}))} style={S.btn('#f472b6')}>+ Record Disbursement</button>
              )
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function WaiversView({ showAuthorise }) {
  const [waivers, setWaivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg]         = useState('');

  const load = () => { api.get('/finance/waivers/').then(r => setWaivers(r.data)).finally(() => setLoading(false)); };
  useEffect(() => { load(); }, []);

  const authorise = async (id, action) => {
    try {
      const r = await api.post(`/finance/waivers/${id}/authorise/`, { action });
      setMsg(`✅ ${r.data.message || 'Waiver ' + action + 'd.'}`);
      load();
    } catch(e) { setMsg('❌ Action failed'); }
  };

  return (
    <div>
      {msg && <div style={{ ...S.card, marginBottom:14, color: msg.startsWith('✅')?'#00d4aa':'#f87171', padding:'12px 16px' }}>{msg}</div>}
      <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
        {loading ? <div style={S.empty}>Loading waivers...</div> : waivers.length === 0 ? <div style={S.empty}>No waivers found.</div> : waivers.map(w => (
          <div key={w.id} style={{ ...S.card, borderLeft:`3px solid ${WAIVER_STATUS_COLOR[w.status]}`, padding:'12px 20px' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', flexWrap:'wrap', gap:10 }}>
              <div>
                <div style={{ fontSize:'0.85rem', color:'#fff', fontWeight:600 }}>{w.student_name} <span style={{ fontSize:'0.65rem', color:'#4a6080' }}>({w.admission_number})</span></div>
                <div style={{ fontSize:'0.72rem', color:'#94a3b8', marginTop:2 }}>{w.description}</div>
                <div style={{ fontSize:'0.65rem', color:'#4a6080', marginTop:4 }}>Type: {w.waiver_type_display} · Year: {w.academic_year} · Requested by: {w.requested_by_name}</div>
              </div>
              <div style={{ display:'flex', gap:10, alignItems:'center' }}>
                <div style={{ fontSize:'1rem', fontWeight:700, color:'#a78bfa', fontFamily:"system-ui, sans-serif" }}>KES {parseFloat(w.amount).toLocaleString()}</div>
                <span style={S.tag(WAIVER_STATUS_COLOR[w.status])}>{w.status_display}</span>
              </div>
            </div>
            {showAuthorise && w.status === 'PENDING' && (
              <div style={{ display:'flex', gap:10, marginTop:12 }}>
                <button onClick={() => authorise(w.id, 'approve')} style={S.btn('#00d4aa')}>✓ Approve & Apply</button>
                <button onClick={() => authorise(w.id, 'reject')} style={S.btn('#ef4444')}>✗ Reject</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function MpesaLogsView() {
  const [logs, setLogs]         = useState([]);
  const [statusFilter, setStatus] = useState('UNMATCHED');
  const [loading, setLoading]   = useState(true);
  const [reconciling, setRec]   = useState(null);
  const [ledgerId, setLedgerId] = useState('');
  const [msg, setMsg]           = useState('');

  const load = () => {
    setLoading(true);
    api.get(`/finance/mpesa/logs/?status=${statusFilter}`).then(r => setLogs(r.data)).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [statusFilter]);

  const reconcile = async (log) => {
    if (!ledgerId) return;
    try {
      const r = await api.post(`/finance/mpesa/logs/${log.id}/reconcile/`, { ledger_id: ledgerId });
      setMsg(`✅ Reconciled — ${r.data.receipt_number}`);
      setRec(null); setLedgerId('');
      load();
    } catch(e) { setMsg('❌ Reconciliation failed'); }
  };

  const statusColor = { RECEIVED:'#3b82f6', PROCESSED:'#00d4aa', UNMATCHED:'#f59e0b', DUPLICATE:'#4a6080', FAILED:'#ef4444' };

  return (
    <div>
      <div style={{ display:'flex', gap:8, marginBottom:16, alignItems:'center' }}>
        <span style={{ fontSize:'0.72rem', color:'#4a6080' }}>Filter:</span>
        {['UNMATCHED','PROCESSED','RECEIVED','FAILED'].map(s => (
          <button key={s} onClick={() => setStatus(s)} style={{ ...S.btn(statusFilter===s?statusColor[s]:'#4a6080'), padding:'5px 12px', fontSize:'0.7rem' }}>{s}</button>
        ))}
      </div>
      {msg && <div style={{ ...S.card, marginBottom:14, color: msg.startsWith('✅')?'#00d4aa':'#f87171', padding:'12px 16px' }}>{msg}</div>}
      <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
        {loading ? <div style={S.empty}>Loading M-Pesa logs...</div> : logs.length === 0 ? <div style={S.empty}>No {statusFilter} transactions.</div> : logs.map(l => (
          <div key={l.id} style={{ ...S.card, borderLeft:`3px solid ${statusColor[l.status]}`, padding:'12px 20px' }}>
            <div style={{ display:'flex', justifyContent:'space-between', flexWrap:'wrap', gap:10, marginBottom:6 }}>
              <div>
                <span style={{ fontFamily:'monospace', color:'#3b82f6', fontWeight:700, fontSize:'0.8rem' }}>{l.trans_id}</span>
                <span style={{ color:'#4a6080', fontSize:'0.7rem', marginLeft:12 }}>{l.first_name} {l.last_name} · {l.msisdn}</span>
              </div>
              <div style={{ display:'flex', gap:10, alignItems:'center' }}>
                <span style={{ fontSize:'0.95rem', fontWeight:700, color:'#00d4aa', fontFamily:"system-ui, sans-serif" }}>KES {parseFloat(l.trans_amount).toLocaleString()}</span>
                <span style={S.tag(statusColor[l.status])}>{l.status_display}</span>
              </div>
            </div>
            <div style={{ fontSize:'0.65rem', color:'#4a6080' }}>Account Ref: <strong style={{ color:'#e2e8f0' }}>{l.bill_ref_number || '—'}</strong> · Received: {new Date(l.received_at).toLocaleString('en-KE')}</div>
            {l.processing_error && <div style={{ fontSize:'0.65rem', color:'#f87171', marginTop:4 }}>Error: {l.processing_error}</div>}
            {l.status === 'UNMATCHED' && (
              reconciling === l.id ? (
                <div style={{ display:'flex', gap:10, marginTop:10, flexWrap:'wrap' }}>
                  <input value={ledgerId} onChange={e => setLedgerId(e.target.value)} style={{ ...S.inp, maxWidth:160 }} placeholder='Ledger ID' />
                  <button onClick={() => reconcile(l)} style={S.btn('#f59e0b')}>✓ Reconcile</button>
                  <button onClick={() => setRec(null)} style={S.btn('#4a6080')}>Cancel</button>
                </div>
              ) : (
                <button onClick={() => setRec(l.id)} style={{ ...S.btn('#f59e0b'), marginTop:10 }}>🔗 Reconcile Manually</button>
              )
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function CollectionReportsView() {
  const [data, setData]   = useState(null);
  const [intake, setIntake] = useState('');
  const [year, setYear]   = useState(new Date().getFullYear().toString());
  const [loading, setLoading] = useState(true);

  const load = () => {
    const params = new URLSearchParams();
    if (intake) params.append('intake', intake);
    if (year)   params.append('year', year);
    setLoading(true);
    api.get(`/finance/reports/collection/?${params}`).then(r => setData(r.data)).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [intake, year]);

  if (loading || !data) return <div style={S.empty}>Loading reports...</div>;

  const rate = data.collection_rate;
  const rateColor = rate >= 80 ? '#00d4aa' : rate >= 60 ? '#f59e0b' : '#ef4444';

  return (
    <div>
      {/* Filters */}
      <div style={{ display:'flex', gap:10, marginBottom:20 }}>
        <select value={intake} onChange={e => setIntake(e.target.value)} style={{ ...S.sel, maxWidth:160 }}>
          <option value=''>All Intakes</option>
          {['JAN','MAR','JUL','SEP'].map(m => <option key={m} value={m}>{m}</option>)}
        </select>
        <input value={year} onChange={e => setYear(e.target.value)} style={{ ...S.inp, maxWidth:100 }} placeholder='Year' />
      </div>

      {/* Summary cards */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(180px,1fr))', gap:12, marginBottom:20 }}>
        {[
          ['Total Students', data.total_students, '#fff'],
          ['Total Charged', `KES ${parseFloat(data.total_charged).toLocaleString()}`, '#ef4444'],
          ['Total Paid', `KES ${parseFloat(data.total_paid).toLocaleString()}`, '#00d4aa'],
          ['Total Waived', `KES ${parseFloat(data.total_waived).toLocaleString()}`, '#a78bfa'],
          ['Outstanding', `KES ${parseFloat(data.outstanding).toLocaleString()}`, '#f59e0b'],
        ].map(([k,v,c]) => (
          <div key={k} style={{ ...S.card, textAlign:'center' }}>
            <div style={{ fontSize:'1.3rem', fontWeight:800, color:c, fontFamily:"system-ui, sans-serif" }}>{v}</div>
            <div style={{ fontSize:'0.62rem', color:'#4a6080', marginTop:4 }}>{k}</div>
          </div>
        ))}
        <div style={{ ...S.card, textAlign:'center', borderTop:`3px solid ${rateColor}` }}>
          <div style={{ fontSize:'1.8rem', fontWeight:800, color:rateColor, fontFamily:"system-ui, sans-serif" }}>{rate}%</div>
          <div style={{ fontSize:'0.62rem', color:'#4a6080', marginTop:4 }}>Collection Rate</div>
          <div style={{ height:4, background:'#111e30', borderRadius:2, marginTop:8 }}>
            <div style={{ height:'100%', width:`${rate}%`, background:rateColor, borderRadius:2 }} />
          </div>
        </div>
      </div>

      {/* Status breakdown */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
        <div style={S.card}>
          <div style={S.title}>Student Status</div>
          {Object.entries(data.status_breakdown || {}).map(([s, count]) => (
            <div key={s} style={{ display:'flex', justifyContent:'space-between', padding:'6px 0', borderBottom:'1px solid #0a1220' }}>
              <span style={S.tag(STATUS_COLOR[s]||'#4a6080')}>{s}</span>
              <span style={{ color:'#fff', fontWeight:700 }}>{count}</span>
            </div>
          ))}
        </div>
        <div style={S.card}>
          <div style={S.title}>Collections by Method</div>
          {Object.entries(data.method_breakdown || {}).map(([m, total]) => (
            <div key={m} style={{ display:'flex', justifyContent:'space-between', padding:'6px 0', borderBottom:'1px solid #0a1220' }}>
              <span style={{ fontSize:'0.75rem', color:'#94a3b8' }}>{m.replace(/_/g,' ')}</span>
              <span style={{ color:METHOD_COLOR[m]||'#fff', fontWeight:700 }}>KES {parseFloat(total).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function DefaultersView() {
  const [defaulters, setDefaulters] = useState([]);
  const [threshold, setThreshold]   = useState('5000');
  const [loading, setLoading]       = useState(true);

  useEffect(() => {
    setLoading(true);
    api.get(`/finance/reports/defaulters/?threshold=${threshold}`).then(r => setDefaulters(r.data)).finally(() => setLoading(false));
  }, [threshold]);

  return (
    <div>
      <div style={{ display:'flex', gap:10, marginBottom:16, alignItems:'center' }}>
        <label style={{ ...S.label, marginBottom:0 }}>Min Balance (KES):</label>
        <input value={threshold} onChange={e => setThreshold(e.target.value)} style={{ ...S.inp, maxWidth:120 }} type='number' />
      </div>
      <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
        {loading ? <div style={S.empty}>Loading...</div> : defaulters.length === 0 ? <div style={S.empty}>No defaulters above KES {parseFloat(threshold).toLocaleString()}.</div> : defaulters.map(l => (
          <div key={l.id} style={{ ...S.card, display:'flex', justifyContent:'space-between', alignItems:'center', padding:'12px 20px', borderLeft:`3px solid #ef4444` }}>
            <div>
              <div style={{ fontSize:'0.85rem', color:'#fff', fontWeight:600 }}>{l.student_name}</div>
              <div style={{ fontSize:'0.68rem', color:'#4a6080' }}>{l.admission_number} · {l.programme_name}</div>
            </div>
            <div style={{ fontSize:'1.1rem', fontWeight:800, color:'#ef4444', fontFamily:"system-ui, sans-serif" }}>{l.balance_display}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ReceiptCard({ receipt: r }) {
  return (
    <div style={{ ...S.card, borderLeft:'3px solid #3b82f6', padding:'12px 20px' }}>
      <div style={{ display:'flex', justifyContent:'space-between', flexWrap:'wrap', gap:10 }}>
        <div>
          <div style={{ fontSize:'0.72rem', color:'#4a6080', fontFamily:'monospace' }}>{r.receipt_number}</div>
          <div style={{ fontSize:'0.85rem', color:'#fff', fontWeight:600, marginTop:3 }}>{r.payment_method}</div>
          {r.mpesa_code && <div style={{ fontSize:'0.65rem', color:'#4a6080', fontFamily:'monospace', marginTop:2 }}>M-Pesa: {r.mpesa_code}</div>}
        </div>
        <div style={{ textAlign:'right' }}>
          <div style={{ fontSize:'1.1rem', fontWeight:800, color:'#00d4aa', fontFamily:"system-ui, sans-serif" }}>KES {parseFloat(r.payment_amount).toLocaleString()}</div>
          <div style={{ fontSize:'0.62rem', color:'#4a6080', marginTop:3 }}>{new Date(r.issued_at).toLocaleDateString('en-KE')}</div>
          {r.balance_after !== null && <div style={{ fontSize:'0.65rem', color:'#4a6080', marginTop:2 }}>Balance after: KES {parseFloat(r.balance_after).toLocaleString()}</div>}
        </div>
      </div>
      {r.is_void && <span style={{ ...S.tag('#ef4444'), marginTop:8, display:'inline-block' }}>VOID</span>}
    </div>
  );
}

function TabBar({ tabs, active, setActive }) {
  return (
    <div style={{ display:'flex', borderBottom:'1px solid #111e30', marginBottom:20, overflowX:'auto' }}>
      {tabs.map(t => (
        <button key={t.id} onClick={() => setActive(t.id)}
          style={{ padding:'10px 18px', background:'none', border:'none', cursor:'pointer', fontFamily:"system-ui, sans-serif", fontSize:'0.8rem', whiteSpace:'nowrap', borderBottom: active===t.id ? '2px solid #3b82f6':'2px solid transparent', color: active===t.id?'#fff':'#4a6080' }}>
          {t.label}
        </button>
      ))}
    </div>
  );
}