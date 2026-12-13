/**
 * ChangePasswordPage.jsx
 * Used for:
 *   1. Forced first-login change (must_change_password = true)
 *   2. Voluntary password change from settings
 *   3. Forgot password — link from login page
 */
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api';

export default function ChangePasswordPage() {
  const { user, logout }       = useAuth();
  const navigate               = useNavigate();
  const [params]               = useSearchParams();
  const isForgot               = params.get('forgot') === '1';
  const isForced               = user?.must_change_password;

  const [form, setForm]        = useState({ current_password:'', new_password:'', confirm_password:'' });
  const [resetEmail, setEmail] = useState('');
  const [loading, setLoading]  = useState(false);
  const [msg, setMsg]          = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [showPass, setShowPass]   = useState(false);
  const set = (k,v) => setForm(f=>({...f,[k]:v}));

  const handleChange = async (e) => {
    e.preventDefault();
    setLoading(true); setMsg('');
    try {
      await api.post('/auth/change-password/', { old_password: form.current_password, new_password: form.new_password });
      setMsg('✅ Password changed. Please log in again.');
      setTimeout(() => { logout(); navigate('/login'); }, 2000);
    } catch(e) {
      setMsg(`❌ ${e.response?.data?.error || 'Failed.'}`);
    }
    setLoading(false);
  };

  const handleResetRequest = async (e) => {
    e.preventDefault();
    setLoading(true); setMsg('');
    try {
      const r = await api.post('/auth/request-password-reset/', { email: resetEmail });
      setMsg(`✅ ${r.data.message}`);
      setResetSent(true);
    } catch(e) {
      setMsg(`❌ ${e.response?.data?.error || 'Failed.'}`);
    }
    setLoading(false);
  };

  const S = {
    root:    { minHeight:'100vh', background:'#194e7d', display:'flex', alignItems:'center', justifyContent:'center', fontFamily:"system-ui, sans-serif", padding:20, boxSizing:'border-box' },
    card:    { width:'100%', maxWidth:420, boxSizing:'border-box', background:'#fff', color:'#17324d', border:'1px solid #cbdceb', borderRadius:16, padding:'36px 32px' },
    title:   { fontSize:'1.3rem', fontWeight:800, color:'#17324d', fontFamily:"system-ui, sans-serif", marginBottom:6 },
    sub:     { fontSize:'0.78rem', color:'#365a79', marginBottom:24, lineHeight:1.5 },
    label:   { fontSize:'0.62rem', color:'#365a79', textTransform:'uppercase', letterSpacing:'0.1em', display:'block', marginBottom:5 },
    inp:     { background:'#f8fbff', border:'1px solid #b9cddd', borderRadius:8, padding:'12px 14px', color:'#17324d', fontSize:'0.88rem', width:'100%', boxSizing:'border-box', fontFamily:"system-ui, sans-serif" },
    btn:     { width:'100%', padding:'13px', background:'#174f83', border:'none', borderRadius:8, color:'#fff', fontFamily:"system-ui, sans-serif", fontWeight:700, fontSize:'0.88rem', cursor:'pointer', marginTop:6 },
    ok:      { padding:'10px 14px', background:'#ecfdf5', border:'1px solid #a7f3d0', borderRadius:8, color:'#047857', fontSize:'0.78rem', marginBottom:16 },
    err:     { padding:'10px 14px', background:'#fef2f2', border:'1px solid #fecaca', borderRadius:8, color:'#b91c1c', fontSize:'0.78rem', marginBottom:16 },
    field:   { marginBottom:16 },
    banner:  { padding:'12px 14px', background:'rgba(245,158,11,0.1)', border:'1px solid rgba(245,158,11,0.3)', borderRadius:8, marginBottom:20 },
  };

  // Forgot password flow
  if (isForgot || !user) {
    return (
      <div style={S.root}>
        <div style={S.card}>
          <div style={{ fontSize:'2rem', marginBottom:12 }}>🔐</div>
          <div style={S.title}>Reset your password</div>
          <div style={S.sub}>
            Enter your institutional email address. The Registrar will be notified to reset your password.
            You can also visit the Registrar's office directly.
          </div>
          {msg && <div style={msg.startsWith('✅') ? S.ok : S.err}>{msg}</div>}
          {!resetSent ? (
            <form onSubmit={handleResetRequest}>
              <div style={S.field}>
                <label style={S.label}>Email address</label>
                <input type='email' value={resetEmail} onChange={e=>setEmail(e.target.value)} style={S.inp} placeholder='you@rvtti.ac.ke' required />
              </div>
              <button type='submit' disabled={loading} style={S.btn}>
                {loading ? 'Sending...' : 'Request password reset'}
              </button>
            </form>
          ) : (
            <div style={{ textAlign:'center', padding:'20px 0' }}>
              <div style={{ fontSize:'2rem', marginBottom:12 }}>✅</div>
              <div style={{ fontSize:'0.82rem', color:'#365a79', lineHeight:1.7 }}>
                The Registrar has been notified. Your current password still works until it is reset.
              </div>
            </div>
          )}
          <button onClick={() => navigate('/login')} style={{ ...S.btn, background:'transparent', border:'1px solid #b9cddd', color:'#174f83', marginTop:12 }}>
            Back to login
          </button>
        </div>
      </div>
    );
  }

  // Forced first-login change
  return (
    <div style={S.root}>
      <div style={S.card}>
        <div style={{ fontSize:'2rem', marginBottom:12 }}>🔑</div>
        <div style={S.title}>
          {isForced ? 'Set your new password' : 'Change password'}
        </div>
        <div style={S.sub}>
          {isForced
            ? 'Your account was created with a default password. You must set a new password before continuing.'
            : 'Choose a strong password for your SmartTVET account.'
          }
        </div>

        {isForced && (
          <div style={S.banner}>
            <div style={{ fontSize:'0.72rem', color:'#92400e', fontWeight:700, marginBottom:3 }}>⚠ PASSWORD CHANGE REQUIRED</div>
            <div style={{ fontSize:'0.7rem', color:'#365a79' }}>You cannot access the system until you set a new password.</div>
          </div>
        )}

        {msg && <div style={msg.startsWith('✅') ? S.ok : S.err}>{msg}</div>}

        <form onSubmit={handleChange}>
          {(
            <div style={S.field}>
              <label style={S.label}>Current password</label>
              <input type='password' value={form.current_password} onChange={e=>set('current_password',e.target.value)} style={S.inp} placeholder='Your current password' required />
            </div>
          )}
          <div style={S.field}>
            <label style={S.label}>New password</label>
            <div style={{ position:'relative' }}>
              <input
                type={showPass ? 'text' : 'password'}
                value={form.new_password}
                onChange={e=>set('new_password',e.target.value)}
                style={{ ...S.inp, paddingRight:44 }}
                placeholder='At least 8 characters'
                required
              />
              <button type='button' onClick={() => setShowPass(!showPass)}
                style={{ position:'absolute', right:10, top:'50%', transform:'translateY(-50%)', background:'none', border:'none', cursor:'pointer', fontSize:'1rem', opacity:0.5 }}>
                {showPass ? '🙈' : '👁'}
              </button>
            </div>
            {/* Strength indicator */}
            {form.new_password && (
              <div style={{ marginTop:6 }}>
                {(() => {
                  const p = form.new_password;
                  const score = [p.length >= 8, /[A-Z]/.test(p), /[0-9]/.test(p), /[^A-Za-z0-9]/.test(p)].filter(Boolean).length;
                  const colors = ['#b91c1c','#92400e','#174f83','#047857'];
                  const labels = ['Too short','Weak','Good','Strong'];
                  return (
                    <div>
                      <div style={{ display:'flex', gap:3, marginBottom:3 }}>
                        {[0,1,2,3].map(i => <div key={i} style={{ flex:1, height:3, borderRadius:2, background: i < score ? colors[score-1] : '#d5e2ef' }} />)}
                      </div>
                      <div style={{ fontSize:'0.62rem', color: colors[score-1] || '#4a6080' }}>{labels[score-1] || 'Enter password'}</div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
          <div style={S.field}>
            <label style={S.label}>Confirm new password</label>
            <input type='password' value={form.confirm_password} onChange={e=>set('confirm_password',e.target.value)} style={S.inp} placeholder='Repeat new password' required />
            {form.confirm_password && form.new_password !== form.confirm_password && (
              <div style={{ fontSize:'0.65rem', color:'#b91c1c', marginTop:4 }}>Passwords do not match</div>
            )}
          </div>
          <button type='submit' disabled={loading || (form.new_password !== form.confirm_password && form.confirm_password)} style={{ ...S.btn, opacity: loading ? 0.7 : 1 }}>
            {loading ? 'Saving...' : isForced ? 'Set my password' : 'Update password'}
          </button>
        </form>

        {!isForced && (
          <button onClick={() => navigate(-1)} style={{ ...S.btn, background:'transparent', border:'1px solid #b9cddd', color:'#174f83', marginTop:10 }}>
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
