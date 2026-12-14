import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';

const S = {
    container: { minHeight: '100vh', background: 'linear-gradient(135deg, #0b2d4d 0%, #174f83 58%, #2c6795 100%)', color: '#0f172a', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "system-ui, sans-serif", padding: '32px 20px' },
    card: { background: '#ffffff', border: '1px solid rgba(255,255,255,0.5)', borderRadius: 20, width: '100%', maxWidth: 780, padding: '34px 38px', boxShadow: '0 28px 70px rgba(3, 18, 34, 0.28)' },
    title: { fontSize: '1.65rem', fontWeight: 800, marginBottom: 7, letterSpacing: '-0.03em', color: '#123f67' },
    subtitle: { color: '#64748b', fontSize: '0.86rem', marginBottom: 22, lineHeight: 1.55 },
    sectionTitle: { fontSize: '0.72rem', fontWeight: 800, color: '#52677a', textTransform: 'uppercase', letterSpacing: '0.09em', margin: '18px 0 10px' },
    row: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 },
    fieldGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 12px' },
    label: { display: 'block', color: '#365a79', fontSize: '0.68rem', fontWeight: 800, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 6 },
    input: { width: '100%', padding: '12px 14px', background: '#f8fafc', border: '1px solid #bcccdc', borderRadius: 9, color: '#0f172a', marginBottom: 14, fontSize: '0.88rem', outline: 'none', transition: 'border-color 0.15s, box-shadow 0.15s' },
    btn: { width: '100%', padding: '13px 16px', background: '#174f83', border: 'none', borderRadius: 9, color: '#fff', fontWeight: 800, cursor: 'pointer', fontSize: '0.92rem', marginTop: 8, boxShadow: '0 8px 18px rgba(23,79,131,0.18)' },
    back: { display: 'inline-flex', alignItems: 'center', gap: 6, padding: '7px 10px', marginBottom: 18, border: '1px solid #d5e2ef', background: '#f8fbfe', color: '#174f83', borderRadius: 8, fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer', textDecoration: 'none' },
    signin: { margin: '24px 0 0', paddingTop: 18, borderTop: '1px solid #d5e2ef', textAlign: 'center', color: '#365a79', fontSize: '0.85rem' },
    link: { color: '#174f83', fontWeight: 700 },
    interestGrid: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 20 },
    chip: (active) => ({ width: '100%', padding: '12px 10px', minHeight: 58, background: active ? '#edf5fc' : '#f8fafc', border: active ? '2px solid #174f83' : '1px solid #d4e0ea', borderRadius: 10, cursor: 'pointer', textAlign: 'left', fontSize: '0.76rem', lineHeight: 1.35, fontWeight: 700, color: active ? '#123f67' : '#52677a', boxShadow: active ? '0 6px 16px rgba(23,79,131,0.08)' : 'none' })
};

function StepProgress({ step }) {
    const steps = ['Your details', 'Programme', 'Interests'];
    return (
        <div className="register-progress" aria-label={`Registration step ${step} of ${steps.length}`}>
            {steps.map((label, index) => {
                const number = index + 1;
                const active = number === step;
                const complete = number < step;
                return (
                    <div key={label} className={`register-step ${active ? 'active' : ''} ${complete ? 'complete' : ''}`}>
                        <div className="register-step-dot">{complete ? '✓' : number}</div>
                        <div className="register-step-label">{label}</div>
                    </div>
                );
            })}
        </div>
    );
}

export default function RegisterPage() {
    const navigate = useNavigate();
    
    const [step, setStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [loadingOptions, setLoadingOptions] = useState(true);
    const [error, setError] = useState('');
    const [programmes, setProgrammes] = useState([]);
    
    const [formData, setFormData] = useState({
        first_name: '',
        last_name: '',
        admission_number: '',
        email: '',
        password: '',
        confirmPassword: '',
        phone_number: '',
        programme_id: '',
        intake_month: '',
        intake_year: '',
    });
    
    const [selectedInterests, setSelectedInterests] = useState([]);

    useEffect(() => {
        let mounted = true;
        api.get('/students/registration-options/')
            .then((response) => {
                if (mounted) setProgrammes(response.data.programmes || []);
            })
            .catch(() => {
                if (mounted) setError('Could not load available programmes. Please try again later.');
            })
            .finally(() => {
                if (mounted) setLoadingOptions(false);
            });
        return () => { mounted = false; };
    }, []);

    const handleInputChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });
    const selectedProgramme = programmes.find((programme) => String(programme.id) === formData.programme_id);
    const availableIntakes = selectedProgramme?.intakes || [];
    const availableInterests = selectedProgramme?.interests || [];

    const toggleInterest = (interest) => {
        if (selectedInterests.includes(interest)) {
            setSelectedInterests(selectedInterests.filter(i => i !== interest));
        } else {
            setSelectedInterests([...selectedInterests, interest]);
        }
    };

    const validateStepOne = (e) => {
        e.preventDefault();
        setError('');
        
        // Confirm Password Match Check
        if (formData.password !== formData.confirmPassword) {
            setError("Passwords do not match. Please verify your credentials.");
            return;
        }
        
        setStep(2);
    };

    const validateStepTwo = (e) => {
        e.preventDefault();
        setError('');
        setStep(3);
    };

    const handleInitialSignup = async () => {
        setError('');
        if (!selectedInterests.length) {
            setError('Select at least one field of interest from your programme.');
            return;
        }
        setLoading(true);
        try {
            await api.post('/students/register/direct/', {
                first_name: formData.first_name,
                last_name: formData.last_name,
                admission_number: formData.admission_number,
                email: formData.email,
                password: formData.password,
                phone_number: formData.phone_number,
                programme: Number(formData.programme_id),
                intake_month: formData.intake_month,
                intake_year: Number(formData.intake_year),
                fields_of_interest: selectedInterests
            });
            setStep(4);
        } catch (err) {
            const responseError = err.response?.data;
            setError(
                responseError?.error
                || responseError?.intake_month?.[0]
                || responseError?.detail
                || 'Registration failed. Check your details and try again.'
            );
        } finally {
            setLoading(false);
        }
    };

    const handleFinalBypassTransition = (e) => {
        e.preventDefault();
        navigate('/login');
    };

    return (
        <div style={S.container}>
            <style>{`
                .register-card-shell { position: relative; }
                .register-progress { display: grid; grid-template-columns: repeat(3, 1fr); margin: 4px 0 26px; border: 1px solid #dce7f0; border-radius: 12px; overflow: hidden; background: #f8fafc; }
                .register-step { position: relative; display: flex; align-items: center; gap: 8px; justify-content: center; min-height: 52px; color: #7b8f9e; font-size: 0.72rem; font-weight: 700; border-right: 1px solid #dce7f0; }
                .register-step:last-child { border-right: none; }
                .register-step.active { background: #edf5fc; color: #174f83; }
                .register-step.complete { color: #087a5b; background: #f1faf7; }
                .register-step-dot { width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 1px solid #bcccdc; background: #fff; font-size: 0.68rem; }
                .register-step.active .register-step-dot { border-color: #174f83; background: #174f83; color: #fff; }
                .register-step.complete .register-step-dot { border-color: #22a47a; background: #22a47a; color: #fff; }
                .register-field:focus, .register-card-shell select:focus { border-color: #174f83; box-shadow: 0 0 0 3px rgba(23,79,131,0.10); }
                .register-card-shell button:disabled { opacity: 0.55; cursor: not-allowed; }
                @media (max-width: 640px) {
                    .register-card-shell { padding: 24px 18px !important; border-radius: 16px !important; }
                    .register-progress { margin-bottom: 20px; }
                    .register-step { min-height: 58px; flex-direction: column; gap: 3px; font-size: 0.62rem; }
                    .register-card-shell [style*="grid-template-columns"] { grid-template-columns: 1fr !important; }
                    .interest-grid-mobile { grid-template-columns: 1fr 1fr !important; }
                }
            `}</style>
            <div className="register-card-shell" style={S.card}>
                {step < 4 && <StepProgress step={step} />}
                {step === 1 && <Link to="/" style={S.back}>← Back to home</Link>}
                {(step === 2 || step === 3) && (
                    <button type="button" style={S.back} disabled={loading} onClick={() => setStep(current => current - 1)}>
                        ← Back to {step === 2 ? 'personal details' : 'programme'}
                    </button>
                )}
                {error && <div style={{ color: '#b91c1c', background: '#fef2f2', padding: 12, borderRadius: 8, fontSize: '0.8rem', marginBottom: 16 }}>{error}</div>}

                {/* STEP 1: Personal Credentials Section with Password Checks */}
                {step === 1 && (
                    <form onSubmit={validateStepOne}>
                        <h2 style={S.title}>Create Student Account ⬡</h2>
                        <p style={S.subtitle}>Set up your personal details to establish your secure digital school workspace footprint.</p>
                        
                        <div style={S.sectionTitle}>Personal Details</div>
                        <div style={S.row}>
                            <label>
                                <span style={S.label}>First name</span>
                                <input required className="register-field" style={S.input} name="first_name" placeholder="e.g. Oroni" value={formData.first_name} onChange={handleInputChange} />
                            </label>
                            <label>
                                <span style={S.label}>Last name</span>
                                <input required className="register-field" style={S.input} name="last_name" placeholder="e.g. Otieno" value={formData.last_name} onChange={handleInputChange} />
                            </label>
                        </div>
                        <label>
                            <span style={S.label}>Admission number</span>
                            <input required className="register-field" style={S.input} name="admission_number" placeholder="e.g. RVTTI/CS/2026" value={formData.admission_number} onChange={handleInputChange} />
                        </label>
                        
                        <div style={S.sectionTitle}>Security Credentials</div>
                        <label>
                            <span style={S.label}>Institutional email</span>
                            <input required className="register-field" type="email" style={S.input} name="email" placeholder="you@institution.ac.ke" value={formData.email} onChange={handleInputChange} />
                        </label>
                        <div style={S.fieldGrid}>
                            <label>
                                <span style={S.label}>Access password</span>
                                <input required className="register-field" type="password" style={S.input} name="password" placeholder="Create password" value={formData.password} onChange={handleInputChange} />
                            </label>
                            <label>
                                <span style={S.label}>Confirm password</span>
                                <input required className="register-field" type="password" style={S.input} name="confirmPassword" placeholder="Repeat password" value={formData.confirmPassword} onChange={handleInputChange} />
                            </label>
                        </div>
                        <label>
                            <span style={S.label}>Phone number</span>
                            <input required className="register-field" style={S.input} name="phone_number" placeholder="e.g. 0712 345 678" value={formData.phone_number} onChange={handleInputChange} />
                        </label>
                        
                        <button type="submit" style={S.btn}>Academic Placement →</button>
                    </form>
                )}

                {/* STEP 2: Select a configured programme and intake */}
                {step === 2 && (
                    <form onSubmit={validateStepTwo}>
                        <h2 style={S.title}>Choose Your Programme</h2>
                        <p style={S.subtitle}>Select a programme and an intake currently open for applications.</p>
                        
                        {loadingOptions ? (
                            <p style={S.subtitle}>Loading available programmes…</p>
                        ) : programmes.length === 0 ? (
                            <p style={{ ...S.subtitle, color: '#b91c1c' }}>
                                No programmes with available intakes are open for applications yet. Please contact the Registrar.
                            </p>
                        ) : (
                            <>
                                <div style={S.sectionTitle}>Department and Programme</div>
                                <label>
                                    <span style={S.label}>Programme</span>
                                    <select
                                        required
                                        className="register-field"
                                        style={S.input}
                                        name="programme_id"
                                        value={formData.programme_id}
                                        onChange={(e) => {
                                            setSelectedInterests([]);
                                            setFormData({
                                                ...formData,
                                                programme_id: e.target.value,
                                                intake_month: '',
                                                intake_year: '',
                                            });
                                        }}
                                    >
                                        <option value="">Select a programme</option>
                                        {programmes.map((programme) => (
                                            <option key={programme.id} value={programme.id}>
                                                {programme.department} — {programme.code}: {programme.name} ({programme.level || 'Level not set'})
                                            </option>
                                        ))}
                                    </select>
                                </label>

                                {selectedProgramme?.entry_requirement && (
                                    <p style={{ ...S.subtitle, color: '#334155', background: '#f1f5f9', padding: 12, borderRadius: 8, marginTop: -8 }}>
                                        <strong>Minimum entry requirement:</strong> {selectedProgramme.entry_requirement}
                                    </p>
                                )}

                                <div style={S.sectionTitle}>Intake</div>
                                <label>
                                    <span style={S.label}>Intake period</span>
                                    <select
                                        required
                                        className="register-field"
                                        style={S.input}
                                        name="intake"
                                        value={formData.intake_month && formData.intake_year
                                            ? `${formData.intake_month}-${formData.intake_year}`
                                            : ''}
                                        disabled={!availableIntakes.length}
                                        onChange={(e) => {
                                            const [intake_month, intake_year] = e.target.value.split('-');
                                            setFormData({ ...formData, intake_month, intake_year });
                                        }}
                                    >
                                        <option value="">Select an intake</option>
                                        {availableIntakes.map((intake) => (
                                            <option key={`${intake.month}-${intake.year}`} value={`${intake.month}-${intake.year}`}>
                                                {intake.month} {intake.year}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            </>
                        )}
                        
                        <button
                            type="submit"
                            style={{ ...S.btn, opacity: loadingOptions || !programmes.length ? 0.6 : 1 }}
                            disabled={loadingOptions || !programmes.length}
                        >
                            Continue →
                        </button>
                    </form>
                )}

                {/* STEP 3: Curated Tailored Interest Matrix */}
                {step === 3 && (
                    <div>
                        <h2 style={S.title}>Tailor Your Engine</h2>
                        <p style={S.subtitle}>Select one or more fields linked to {selectedProgramme?.department} — {selectedProgramme?.name}. These choices guide programme and career recommendations.</p>
                        
                        <div style={S.sectionTitle}>Programme Interests ({selectedInterests.length} selected)</div>
                        <div className="interest-grid-mobile" style={S.interestGrid}>
                            {availableInterests.map(interest => (
                                <button type="button" key={interest} aria-pressed={selectedInterests.includes(interest)} style={S.chip(selectedInterests.includes(interest))} onClick={() => toggleInterest(interest)}>
                                    {interest}
                                </button>
                            ))}
                        </div>

                        <button style={S.btn} onClick={handleInitialSignup} disabled={loading}>
                            {loading ? 'Instantiating Footprint...' : 'Finalize Registration ⚡'}
                        </button>
                    </div>
                )}

                {/* STEP 4: Registration Success Handshake */}
                {step === 4 && (
                    <div style={{ textAlign: 'center' }}>
                        <h2 style={S.title}>Registration Complete! 🎉</h2>
                        <p style={S.subtitle}>Your application has been submitted. The Registrar will review it and assign your class schedule.</p>
                        <div style={{ background: '#f1f5f9', padding: 16, borderRadius: 8, fontSize: '0.85rem', color: '#334155', marginBottom: 20 }}>
                            <strong>Application:</strong> Pending Registrar review<br/>
                            <strong>Programme:</strong> {selectedProgramme?.name || '—'}<br/>
                            <strong>Intake:</strong> {formData.intake_month} {formData.intake_year}
                        </div>
                        <button style={S.btn} onClick={handleFinalBypassTransition}>Sign in to check application status →</button>
                    </div>
                )}
                {step < 4 && (
                    <p style={S.signin}>
                        Already have an account?{' '}
                        {loading ? <span>Sign in</span> : <Link to="/login" style={S.link}>Sign in</Link>}
                    </p>
                )}
            </div>
        </div>
    );
}
