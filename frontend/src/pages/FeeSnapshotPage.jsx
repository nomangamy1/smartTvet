import { useEffect, useState } from 'react';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import api from '../api';

const card = { background: '#fff', color: '#17324d', border: '1px solid #cbdceb', borderRadius: 8, padding: 20 };
const input = { padding: 8, margin: '6px 0 16px', display: 'block', maxWidth: '100%' };

function errorMessage(error) {
  const data = error.response?.data;
  return data ? JSON.stringify(data) : 'The request failed. Please try again.';
}

export default function FeeSnapshotPage() {
  const { user } = useAuth();
  const registrar = user?.role === 'REGISTRAR';
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [intake, setIntake] = useState('');
  const [asOf, setAsOf] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    api.get(registrar ? '/finance/snapshot-options/' : '/finance/my-ledger/')
      .then(response => { if (active) setData(response.data); })
      .catch(err => { if (active) setError(errorMessage(err)); });
    return () => { active = false; };
  }, [registrar]);

  const upload = async event => {
    event.preventDefault();
    if (!window.confirm('Replace the current snapshot for this entire intake? Students omitted from this file will have no displayed balance.')) return;
    const body = new FormData();
    body.append('intake', intake);
    body.append('as_of', asOf);
    body.append('file', file);
    setBusy(true); setError(''); setNotice('');
    try {
      const response = await api.post('/finance/snapshots/', body, { headers: { 'Content-Type': 'multipart/form-data' } });
      setNotice(`Snapshot saved for ${response.data.count} students, dated ${response.data.as_of}.`);
    } catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  };

  const home = registrar ? '/dashboard/registrar' : '/dashboard/student';
  return <DashboardLayout title={registrar ? 'Fee snapshots' : 'My fee balance'} lightContent
    navItems={[{ icon: '⬡', label: 'Dashboard', path: home }, { icon: '💰', label: 'Finance', path: `${home}/finance` }]}>
    <section style={card}>
      <p>Balances are from the Registrar’s uploaded snapshot, not a live payment system.</p>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {!data && !error && <p>Loading…</p>}
      {data && registrar && <form onSubmit={upload}>
        <p>Upload a complete UTF-8 CSV with headers <code>admission_number,balance</code>. Use numbers without currency symbols or thousands separators; negative balances represent credit. Maximum 5,000 students and 1 MB.</p>
        <p>The new file replaces the entire intake snapshot. Missing students will have no displayed balance. No payments, receipts or statements are recorded.</p>
        <label>Department, course and intake<select style={input} value={intake} onChange={event => setIntake(event.target.value)} required>
          <option value="">Select intake</option>
          {data.map(item => <option key={item.id} value={item.id}>{item.department} — {item.programme} ({item.programme_code}) — {item.month} {item.year}</option>)}
        </select></label>
        <label>Balance as of<input style={input} type="date" value={asOf} onChange={event => setAsOf(event.target.value)} required /></label>
        <label>CSV file<input style={input} type="file" accept=".csv,text/csv" onChange={event => setFile(event.target.files[0])} required /></label>
        <button type="submit" disabled={busy || !file}>Upload complete snapshot</button>
      </form>}
      {data && !registrar && (data.balance === null
        ? <p>No balance is available for you in the latest snapshot. Contact the Registrar.</p>
        : <><h2>KES {data.balance}</h2><p>As of {data.as_of} · Uploaded {new Date(data.uploaded_at).toLocaleString()}</p></>)}
    </section>
  </DashboardLayout>;
}
