import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import api from '../api';

const S = {
    container: { minHeight: '100vh', background: '#f8fafc', color: '#0f172a', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: "'Syne', sans-serif", padding: 20 },
    card: { background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 16, width: '100%', maxWidth: 500, padding: 36, boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.05), 0 8px 10px -6px rgba(0, 0, 0, 0.05)' },
    title: { fontSize: '1.75rem', fontWeight: 800, marginBottom: 8, letterSpacing: '-0.5px', color: '#0f4c81' },
    subtitle: { color: '#64748b', fontSize: '0.85rem', marginBottom: 24, fontFamily: 'sans-serif', lineHeight: 1.5 },
    sectionTitle: { fontSize: '0.9rem', fontWeight: 700, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 12, borderBottom: '1px solid #e2e8f0', paddingBottom: 6 },
    row: { display: 'flex', gap: 12 },
    input: { width: '100%', padding: '12px 16px', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: 8, color: '#0f172a', marginBottom: 16, fontSize: '0.9rem', outline: 'none', fontFamily: 'sans-serif', transition: 'border 0.2s' },
    select: { width: '100%', padding: '12px 16px', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: 8, color: '#0f172a', marginBottom: 16, fontSize: '0.9rem', outline: 'none', appearance: 'none', fontFamily: 'sans-serif' },
    btn: { width: '100%', padding: 14, background: '#0f4c81', border: 'none', borderRadius: 8, color: '#fff', fontWeight: 700, cursor: 'pointer', fontSize: '0.95rem', marginTop: 8, transition: 'background 0.2s' },
    interestGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 20 },
    chip: (active) => ({ padding: '12px', background: active ? '#0f4c8110' : '#f1f5f9', border: active ? '2px solid #0f4c81' : '1px solid #cbd5e1', borderRadius: 8, cursor: 'pointer', textAlign: 'center', fontSize: '0.75rem', fontWeight: 600, color: active ? '#0f4c81' : '#64748b', transition: 'all 0.15s' })
};

const STATIC_INTEREST_MAP = {
    "Computer Science": ["Machine Learning", "Embedded Systems", "Mobile Dev", "Cloud Architecture", "Cybersecurity", "Data Engineering"],
    "Electrical Engineering": ["Power Systems", "Automation & PLC", "Digital Electronics", "Renewable Energy", "Microcontrollers"],
    "Agriculture": ["Agribusiness System", "Crop Protection", "Soil Science", "Hydroponics Automation", "Farm Machinery"],
    "Default": ["General Research", "Technical Writing", "Project Management", "Data Analysis"]
};

export default function RegisterPage() {
    const navigate = useNavigate();
    const { loadUser } = useContext(AuthContext);
    
    const [step, setStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    
    const [formData, setFormData] = useState({
        first_name: '',
        last_name: '',
        admission_number: '',
        email: '',
        password: '',
        phone_number: '',
        department: '', 
        course: '',
        class_group: '',
        otp_code: ''
    });
    
    const [departments, setDepartments] = useState([]);
    const [courses, setCourses] = useState([]);
    const [classes, setClasses] = useState([]);
    const [selectedInterests, setSelectedInterests] = useState([]);

    useEffect(() => {
        const fetchDepartments = async () => {
            try {
                const res = await api.get('/programmes/departments/');
                setDepartments(res.data.results || res.data);
            } catch (err) {
                console.error("Failed to load departments from API backend context", err);
            }
        };
        fetchDepartments();
    }, []);

    useEffect(() => {
        if (!formData.department) return;
        const fetchCourses = async () => {
            try {
                const res = await api.get(`/programmes/?department=${formData.department}`);
                setCourses(res.data.results || res.data);
                setFormData(prev => ({ ...prev, course: '', class_group: '' }));
                setSelectedInterests([]);
            } catch (err) {
                console.error("Failed to filter courses", err);
            }
        };
        fetchCourses();
    }, [formData.department]);

    useEffect(() => {
        if (!formData.course) return;
        const fetchClasses = async () => {
            try {
                const res = await api.get(`/programmes/intakes/?programme=${formData.course}`);
                setClasses(res.data.results || res.data);
                setFormData(prev => ({ ...prev, class_group: '' }));
            } catch (err) {
                console.error("Failed to pull active intake cohorts", err);
            }
        };
        fetchClasses();
    }, [formData.course]);

    const handleInputChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value.trim() });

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
        const phoneRegex = /^(?:254|\+254|0)?(7|1)\d{8}$/;
        if (!phoneRegex.test(formData.phone_number)) {
            setError('Please enter a valid Kenyan phone number (07... or 01...).');
            return;
        }
        if (formData.password.length < 8) {
            setError('Password must contain at least 8 tracking indicators.');
            return;
        }
        setStep(2);
    };

    const validateStepTwo = (e) => {
        e.preventDefault();
        setError('');
        if (!formData.course || !formData.class_group) {
            setError('Please fill out all academic structural divisions.');
            return;
        }
        setStep(3);
    };

    const handleInitialSignup = async () => {
        if (selectedInterests.length === 0) {
            setError('Select at least one workspace interest node to construct your AI feed.');
            return;
        }

        setError('');
        loading && setLoading(true);
        try {
            await api.post('/students/register/direct/', {
                first_name: formData.first_name,
                last_name: formData.last_name,
                admission_number: formData.admission_number,
                email: formData.email,
                password: formData.password,
                phone_number: formData.phone_number,
                course: formData.course, 
                class_group: formData.class_group, 
                fields_of_interest: selectedInterests 
            });
            setStep(4);
        } catch (err) {
            setError(err.response?.data?.error || 'Account registration failed. Check model inputs.');
        } finally {
            setLoading(false);
        }
    };

    const handleVerifyOtp = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            const response = await api.post('/students/register/verify/', {
                admission_number: formData.admission_number,
                otp_code: formData.otp_code
            });

            const { access, refresh } = response.data;
            localStorage.setItem('access_token', access);
            localStorage.setItem('refresh_token', refresh);
            
            if (loadUser) await loadUser();
            navigate('/dashboard/student');
        } catch (err) {
            setError(err.response?.data?.error || 'Invalid OTP confirmation signature.');
        } finally {
            setLoading(false);
        }
    };

    const activeDeptObj = departments.find(d => String(d.id) === String(formData.department));
    const availableInterests = STATIC_INTEREST_MAP[activeDeptObj?.name] || STATIC_INTEREST_MAP["Default"];

    return (
        <div style={S.container}>
            <div style={S.card}>
                {error && <div style={{ color: '#b91c1c', background: '#fef2f2', padding: 12, borderRadius: 8, fontSize: '0.8rem', marginBottom: 16, border: '1px solid #fca5a5', fontFamily: 'sans-serif' }}>{error}</div>}

                {/* STEP 1: Personal Credentials Section */}
                {step === 1 && (
                    <form onSubmit={validateStepOne}>
                        <h2 style={S.title}>Create Account ⬡</h2>
                        <p style={S.subtitle}>Set up your personal details to gain access to the SmartTVET terminal portal.</p>
                        
                        <div style={S.sectionTitle}>Personal Details</div>
                        <div style={S.row}>
                            <input required style={S.input} name="first_name" placeholder="First Name" value={formData.first_name} onChange={handleInputChange} />
                            <input required style={S.input} name="last_name" placeholder="Last Name" value={formData.last_name} onChange={handleInputChange} />
                        </div>
                        <input required style={S.input} name="admission_number" placeholder="Admission Number (e.g., RVTTI/CS/...)" value={formData.admission_number} onChange={handleInputChange} />
                        
                        <div style={S.sectionTitle}>Security & Security Verification</div>
                        <input required type="email" style={S.input} name="email" placeholder="Institutional Email" value={formData.email} onChange={handleInputChange} />
                        <input required type="password" style={S.input} name="password" placeholder="Create Access Password" value={formData.password} onChange={handleInputChange} />
                        <input required style={S.input} name="phone_number" placeholder="Phone Number (e.g., 07XXXXXXXX)" value={formData.phone_number} onChange={handleInputChange} />
                        
                        <button type="submit" style={S.btn}>Academic Placement →</button>
                    </form>
                )}

                {/* STEP 2: Clean Dynamic Academic Sync Sections */}
                {step === 2 && (
                    <form onSubmit={validateStepTwo}>
                        <h2 style={S.title}>Academic Mapping</h2>
                        <p style={S.subtitle}>Your choices dynamically cascade straight from our backend tracking modules.</p>
                        
                        <div style={S.sectionTitle}>Department Allocation</div>
                        <select required name="department" style={S.select} value={formData.department} onChange={handleInputChange}>
                            <option value="" disabled>Select Department</option>
                            {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                        </select>

                        <div style={S.sectionTitle}>Course Cluster</div>
                        <select required name="course" style={S.select} value={formData.course} onChange={handleInputChange} disabled={!formData.department}>
                            <option value="">{formData.department ? "Select Course" : "Awaiting Department..."}</option>
                            {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>

                        {/* Search Engine Class Interface */}
                        <div style={{ position: 'relative' }}>
                            <div style={S.sectionTitle}>Search & Select Your Class Group</div>
                            <input 
                                type="text" 
                                style={S.input}
                                placeholder={formData.course ? "Type to search class code (e.g., ccsb26j)..." : "Awaiting Course Selection..."}
                                disabled={!formData.course}
                                value={formData.class_group}
                                onChange={(e) => setFormData({ ...formData, class_group: e.target.value })}
                            />
                            
                            {formData.course && formData.class_group && !classes.some(cl => cl.code === formData.class_group) && (
                                <div style={{
                                    position: 'absolute',
                                    top: '100%',
                                    left: 0,
                                    right: 0,
                                    background: '#ffffff',
                                    border: '1px solid #cbd5e1',
                                    borderRadius: 8,
                                    zIndex: 50,
                                    maxHeight: 180,
                                    overflowY: 'auto',
                                    marginTop: -12,
                                    boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)'
                                }}>
                                    {classes
                                        .filter(cl => cl.code.toLowerCase().includes(formData.class_group.toLowerCase()))
                                        .map(cl => (
                                            <div 
                                                key={cl.id} 
                                                onClick={() => setFormData({ ...formData, class_group: cl.code })}
                                                style={{ padding: '10px 16px', cursor: 'pointer', fontSize: '0.85rem', borderBottom: '1px solid #f1f5f9' }}
                                                onMouseEnter={(e) => e.target.style.background = '#f1f5f9'}
                                                onMouseLeave={(e) => e.target.style.background = 'none'}
                                            >
                                                {cl.code}
                                            </div>
                                        ))}
                                    {classes.filter(cl => cl.code.toLowerCase().includes(formData.class_group.toLowerCase())).length === 0 && (
                                        <div style={{ padding: '10px 16px', fontSize: '0.85rem', color: '#64748b' }}>
                                            No matching class tracking code found
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                        
                        <button type="submit" style={S.btn}>Workspace Specialization →</button>
                    </form>
                )}

                {/* STEP 3: Curated Tailored Interest Matrix */}
                {step === 3 && (
                    <div>
                        <h2 style={S.title}>Tailor Your Engine</h2>
                        <p style={S.subtitle}>Select your primary research domains. SmartTVET uses these options to prioritize your technical dashboard feed.</p>
                        
                        <div style={S.sectionTitle}>Recommended Interest Tracks</div>
                        <div style={S.interestGrid}>
                            {availableInterests.map(interest => (
                                <div key={interest} style={S.chip(selectedInterests.includes(interest))} onClick={() => toggleInterest(interest)}>
                                    {interest}
                                </div>
                            ))}
                        </div>

                        <button style={{ ...S.btn, opacity: loading ? 0.7 : 1 }} onClick={handleInitialSignup} disabled={loading}>
                            {loading ? 'Processing Profiles...' : 'Request Verification Token ⚡'}
                        </button>
                    </div>
                )}

                {/* STEP 4: SMS OTP Security Guard */}
                {step === 4 && (
                    <form onSubmit={handleVerifyOtp}>
                        <h2 style={S.title}>Security Verification</h2>
                        <p style={S.subtitle}>An identity validation token was pushed to your phone endpoint. Verify your terminal session signature.</p>
                        
                        <div style={S.sectionTitle}>Enter 6-Digit OTP</div>
                        <input required style={{ ...S.input, letterSpacing: '8px', textAlign: 'center', fontSize: '1.4rem', fontWeight: 'bold' }} name="otp_code" placeholder="XXXXXX" maxLength={6} value={formData.otp_code} onChange={handleInputChange} />
                        
                        <button type="submit" style={{ ...S.btn, opacity: loading ? 0.7 : 1 }} disabled={loading}>
                            {loading ? 'Authenticating Handshake...' : 'Unlock System Workspace ⚡'}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
}
