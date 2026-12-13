import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';

const S = {
    container: { minHeight: '100vh', background: '#194e7d', color: '#0f172a', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "system-ui, sans-serif", padding: 20 },
    card: { background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 16, width: '100%', maxWidth: 500, padding: 36, boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.05), 0 8px 10px -6px rgba(0, 0, 0, 0.05)' },
    title: { fontSize: '1.75rem', fontWeight: 800, marginBottom: 8, letterSpacing: '-0.5px', color: '#0f4c81' },
    subtitle: { color: '#64748b', fontSize: '0.85rem', marginBottom: 24, fontFamily: 'sans-serif', lineHeight: 1.5 },
    sectionTitle: { fontSize: '0.9rem', fontWeight: 700, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 12, borderBottom: '1px solid #e2e8f0', paddingBottom: 6 },
    row: { display: 'flex', gap: 12 },
    input: { width: '100%', padding: '12px 16px', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: 8, color: '#0f172a', marginBottom: 16, fontSize: '0.9rem', fontFamily: 'sans-serif' },
    btn: { width: '100%', padding: 14, background: '#0f4c81', border: 'none', borderRadius: 8, color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: '0.95rem', marginTop: 8 },
    back: { display: 'inline-block', padding: 0, marginBottom: 20, border: 0, background: 'none', color: '#174f83', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer', textDecoration: 'none' },
    signin: { margin: '24px 0 0', paddingTop: 18, borderTop: '1px solid #d5e2ef', textAlign: 'center', color: '#365a79', fontSize: '0.85rem' },
    link: { color: '#174f83', fontWeight: 700 },
    interestGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 20 },
    chip: (active) => ({ padding: '12px', background: active ? '#0f4c8110' : '#f1f5f9', border: active ? '2px solid #0f4c81' : '1px solid #cbd5e1', borderRadius: 8, cursor: 'pointer', textAlign: 'center', fontSize: '0.75rem', fontWeight: 600, color: active ? '#0f4c81' : '#64748b' })
};

const STATIC_INTERESTS = ["Machine Learning", "Cybersecurity", "Renewable Energy", "Automation & PLC", "General Tech Research", "Project Management"];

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
        setStep(3);
    };

    const handleInitialSignup = async () => {
        setError('');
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
                fields_of_interest: selectedInterests.length > 0 ? selectedInterests : ["General Research"]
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
            <div style={S.card}>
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
                            <input required style={S.input} name="first_name" placeholder="First Name" value={formData.first_name} onChange={handleInputChange} />
                            <input required style={S.input} name="last_name" placeholder="Last Name" value={formData.last_name} onChange={handleInputChange} />
                        </div>
                        <input required style={S.input} name="admission_number" placeholder="Admission Number (e.g., RVTTI/CS/2026)" value={formData.admission_number} onChange={handleInputChange} />
                        
                        <div style={S.sectionTitle}>Security Credentials</div>
                        <input required type="email" style={S.input} name="email" placeholder="Institutional Email" value={formData.email} onChange={handleInputChange} />
                        <input required type="password" style={S.input} name="password" placeholder="Create Access Password" value={formData.password} onChange={handleInputChange} />
                        <input required type="password" style={S.input} name="confirmPassword" placeholder="Confirm Access Password" value={formData.confirmPassword} onChange={handleInputChange} />
                        <input required style={S.input} name="phone_number" placeholder="Phone Number" value={formData.phone_number} onChange={handleInputChange} />
                        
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
                                <select
                                    required
                                    style={S.input}
                                    name="programme_id"
                                    value={formData.programme_id}
                                    onChange={(e) => setFormData({
                                        ...formData,
                                        programme_id: e.target.value,
                                        intake_month: '',
                                        intake_year: '',
                                    })}
                                >
                                    <option value="">Select a programme</option>
                                    {programmes.map((programme) => (
                                        <option key={programme.id} value={programme.id}>
                                            {programme.department} — {programme.code}: {programme.name} ({programme.level || 'Level not set'})
                                        </option>
                                    ))}
                                </select>

                                {selectedProgramme?.entry_requirement && (
                                    <p style={{ ...S.subtitle, color: '#334155', background: '#f1f5f9', padding: 12, borderRadius: 8, marginTop: -8 }}>
                                        <strong>Minimum entry requirement:</strong> {selectedProgramme.entry_requirement}
                                    </p>
                                )}

                                <div style={S.sectionTitle}>Intake</div>
                                <select
                                    required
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
                        <p style={S.subtitle}>Select your primary research domains to prioritize your AI student dashboard tracking feeds.</p>
                        
                        <div style={S.sectionTitle}>Recommended Tracks</div>
                        <div style={S.interestGrid}>
                            {STATIC_INTERESTS.map(interest => (
                                <div key={interest} style={S.chip(selectedInterests.includes(interest))} onClick={() => toggleInterest(interest)}>
                                    {interest}
                                </div>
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
