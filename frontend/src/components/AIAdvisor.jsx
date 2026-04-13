/**
 * AIAdvisor.jsx — SmartTVET AI Component
 * ========================================
 * Reusable component dropped onto any student page.
 * Accepts the page's data, builds a role-specific prompt,
 * calls Claude, and renders a personalised message.
 *
 * Usage:
 *   <AIAdvisor context="attendance" data={attendanceData} studentName="John" />
 *   <AIAdvisor context="results"    data={resultsData}    studentName="John" />
 *   <AIAdvisor context="finance"    data={financeData}    studentName="John" />
 *
 * context values: 'attendance' | 'results' | 'finance' | 'workshop'
 *
 * For staff (HOD/Principal), pass role="hod" or role="principal"
 * and a different set of prompts fires.
 */

import { useState, useEffect, useRef } from 'react';
import api from '../api';

// ── Style ─────────────────────────────────────────────────────
const S = {
  wrap: (expanded) => ({
    background: 'linear-gradient(135deg, rgba(99,102,241,0.08) 0%, rgba(139,92,246,0.05) 100%)',
    border: '1px solid rgba(139,92,246,0.25)',
    borderRadius: 14,
    overflow: 'hidden',
    transition: 'all 0.3s ease',
  }),
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '14px 18px',
    cursor: 'pointer',
    userSelect: 'none',
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.9rem',
    flexShrink: 0,
  },
  name: {
    fontSize: '0.78rem',
    fontWeight: 700,
    color: '#c4b5fd',
    fontFamily: "'Syne', sans-serif",
  },
  status: {
    fontSize: '0.6rem',
    color: '#6b7280',
    marginTop: 2,
  },
  body: {
    padding: '0 18px 16px',
    borderTop: '1px solid rgba(139,92,246,0.15)',
  },
  text: {
    fontSize: '0.8rem',
    color: '#e2e8f0',
    lineHeight: 1.7,
    marginTop: 14,
    whiteSpace: 'pre-wrap',
  },
  typing: {
    display: 'flex',
    gap: 4,
    alignItems: 'center',
    padding: '14px 0 6px',
  },
  dot: (delay) => ({
    width: 6,
    height: 6,
    borderRadius: '50%',
    background: '#8b5cf6',
    animation: 'aiBounce 1.2s infinite',
    animationDelay: delay,
  }),
  chatWrap: {
    marginTop: 14,
    borderTop: '1px solid rgba(139,92,246,0.1)',
    paddingTop: 12,
  },
  chatInp: {
    width: '100%',
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(139,92,246,0.2)',
    borderRadius: 8,
    padding: '9px 14px',
    color: '#fff',
    fontSize: '0.78rem',
    fontFamily: "'DM Sans', sans-serif",
    boxSizing: 'border-box',
    outline: 'none',
  },
  chatBtn: {
    marginTop: 8,
    padding: '7px 18px',
    borderRadius: 7,
    border: '1px solid rgba(139,92,246,0.3)',
    background: 'rgba(139,92,246,0.15)',
    color: '#c4b5fd',
    cursor: 'pointer',
    fontSize: '0.72rem',
    fontWeight: 600,
  },
  userMsg: {
    background: 'rgba(99,102,241,0.1)',
    border: '1px solid rgba(99,102,241,0.2)',
    borderRadius: 8,
    padding: '8px 12px',
    fontSize: '0.75rem',
    color: '#a5b4fc',
    marginBottom: 8,
    marginTop: 8,
  },
};

// CSS animation injected once
const STYLE_ID = 'ai-advisor-styles';
if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    @keyframes aiBounce {
      0%,60%,100% { transform: translateY(0); opacity:0.4; }
      30%          { transform: translateY(-5px); opacity:1; }
    }
  `;
  document.head.appendChild(style);
}

// ── Prompt builder ────────────────────────────────────────────

function buildPrompt(context, data, studentName, role, followUp) {
  const name = studentName || 'the student';

  // ── Follow-up question ──────────────────────────────────────
  if (followUp) {
    return `You are an academic advisor AI at RVTTI, a Kenyan TVET institution.
The student's name is ${name}.
Their data: ${JSON.stringify(data, null, 2)}
Context of the page they are on: ${context}

The student is asking: "${followUp}"

Answer their question directly and helpfully. Be warm, specific, and encouraging.
Keep your answer under 4 sentences. No markdown, no bullet points. Plain prose only.`;
  }

  // ── Student prompts ─────────────────────────────────────────
  if (role === 'student' || !role) {
    if (context === 'attendance') {
      return `You are a caring academic advisor AI at RVTTI, a Kenyan TVET institution.
The student's name is ${name}.
Their attendance data: ${JSON.stringify(data, null, 2)}

Write a SHORT, personal, direct message to ${name} about their attendance.
- If their risk level is HIGH or CRITICAL: be urgent but supportive — explain what could happen and give 2 specific actions they can take this week
- If attendance rate is below 70%: warn them clearly about the risk of missing exams or being deregistered
- If attendance is good: briefly affirm it and encourage them to keep it up
- Be warm and human — not robotic
- Mention their actual numbers (attendance rate, risk level)
- End with one specific, practical tip for today
- 3-4 sentences max. No bullets. No markdown. Plain prose.`;
    }

    if (context === 'results') {
      const failedUnits = (data.results_by_unit || []).filter(u => u.best_grade === 'F');
      const pendingUnits = (data.results_by_unit || []).filter(u => !u.best_grade);
      const passedUnits = (data.results_by_unit || []).filter(u => u.is_passing);
      const completionPct = data.completion?.completion_percentage || 0;

      return `You are an academic advisor AI at RVTTI, a Kenyan TVET institution.
The student's name is ${name}.
Their CDACC results data:
- Programme: ${data.programme_name || 'unknown'}
- Completion: ${completionPct}% (${data.completion?.units_passed || 0} of ${data.completion?.total_core_units || 0} core units passed)
- Failed units: ${failedUnits.map(u => u.unit_name).join(', ') || 'none'}
- Pending (not yet examined): ${pendingUnits.length} units
- Passed units: ${passedUnits.map(u => `${u.unit_name} (${u.best_grade})`).join(', ') || 'none yet'}

Write a message to ${name} that:
1. Opens with their progress in human terms (don't just repeat the percentage)
2. If they have failed units — give 2 specific, practical study tips for those exact subjects
3. Based on the units they have PASSED, mention 2-3 real jobs or career paths available to them in Kenya right now
4. One motivational closing sentence

Be warm, specific, encouraging. Mention real unit names and real Kenyan job market context.
4-6 sentences. No bullets. No markdown. Plain prose only.`;
    }

    if (context === 'finance') {
      return `You are a student support advisor at RVTTI, a Kenyan TVET institution.
The student's name is ${name}.
Their fee account data: ${JSON.stringify(data, null, 2)}

Write a message to ${name} about their fee situation.
- If they have an outstanding balance: be clear about the amount, explain what services may be affected if unpaid, and suggest practical options (HELB, family, county bursary, payment plan)
- If they are clear: affirm it briefly
- If they have a HELB record: mention its status and what to do next
- Be empathetic — students in Kenya often struggle with fees. Don't be harsh.
- Mention actual amounts (KES)
- 3-4 sentences. No bullets. No markdown. Plain prose only.`;
    }

    if (context === 'workshop') {
      return `You are an academic advisor at RVTTI, a Kenyan TVET institution.
The student's name is ${name}.
Their timetable and workshop data: ${JSON.stringify(data, null, 2)}

Write a short, helpful message about their upcoming practical sessions.
- Mention any sessions coming up this week
- Remind them to bring necessary PPE or materials if relevant
- Give one tip about making the most of practical/lab time in TVET
- 2-3 sentences. Plain prose. No markdown.`;
    }
  }

  // ── HOD prompt ──────────────────────────────────────────────
  if (role === 'hod') {
    const sectionLabels = {
      enrolment: 'enrolment trends',
      finance: 'fee collection',
      attendance: 'attendance and dropout risk',
      assessment: 'CDACC results and completions',
      workshop: 'workshop and equipment',
    };
    return `You are an academic analyst advising a Head of Department at RVTTI, a Kenyan TVET institution.
Department data for ${sectionLabels[context] || context}: ${JSON.stringify(data, null, 2)}

Write a concise briefing for the HOD that:
1. States the single most important finding in this data (be specific with numbers)
2. Identifies the root cause or the students/units most affected
3. Recommends ONE specific action the HOD should take this week

Tone: professional, direct, actionable. 3-4 sentences. No bullets. No markdown.`;
  }

  // ── Principal prompt ────────────────────────────────────────
  if (role === 'principal') {
    return `You are an executive analyst advising the Principal of RVTTI, a Kenyan TVET institution.
Institution-wide ${context} data: ${JSON.stringify(data, null, 2)}

Write a 3-sentence executive briefing:
1. The headline number or finding that demands attention
2. What it means for the institution (risk, opportunity, or trend)
3. One strategic recommendation

Be direct and specific. Write for a busy school Principal. No bullets. No markdown.`;
  }

  return `Analyse this data and provide a brief, helpful insight: ${JSON.stringify(data)}`;
}

// ── Claude API call ───────────────────────────────────────────

async function callClaude(prompt) {
  // Try primary AI proxy
  try {
    const response = await api.post('/ai/advisor/', { prompt });
    if (response.status === 200) {
      const result = await response.json();
      return result.text || null;
    }
    // If service returns 503 or 502, throw to trigger fallback
    const status = response.status;
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload.error || `AI error ${status}`);
  } catch (err) {
    // propagate error to caller for fallback handling
    throw err;
  }
}

// ── Component ─────────────────────────────────────────────────

export default function AIAdvisor({
  context,        // 'attendance' | 'results' | 'finance' | 'workshop' | 'enrolment' | 'assessment'
  data,           // the page's data object
  studentName,    // student's first name
  role = 'student', // 'student' | 'hod' | 'principal'
  autoLoad = true,  // start generating immediately
}) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(true);
  const [question, setQuestion] = useState('');
  const [chatHistory, setChatHistory] = useState([]); // {who: 'user'|'ai', text: ''}
  const [chatLoading, setChatLoading] = useState(false);
  const hasLoaded = useRef(false);

  // Auto-generate on mount when data is ready
  useEffect(() => {
    if (!data || hasLoaded.current || !autoLoad) return;
    hasLoaded.current = true;
    generate();
  }, [data]);

  const generate = async () => {
    if (!data) return;
    setLoading(true);
    setError('');
    try {
      const prompt = buildPrompt(context, data, studentName, role, null);
      const result = await callClaude(prompt);
      setText(result || 'No insight available right now.');
    } catch {
      setError('AI advisor is unavailable right now. Try again later.');
    }
    setLoading(false);
  };

  const askFollowUp = async () => {
    if (!question.trim() || chatLoading) return;
    const q = question.trim();
    setQuestion('');
    setChatHistory(h => [...h, { who: 'user', text: q }]);
    setChatLoading(true);
    try {
      const prompt = buildPrompt(context, data, studentName, role, q);
      let answer;
      try {
        answer = await callClaude(prompt);
      } catch (e) {
        // fallback: if AI unavailable, inform user and let them run placement demo
        answer = null;
      }
      setChatHistory(h => [...h, { who: 'ai', text: answer || 'AI is unavailable right now. Try the placement demo below.' }]);
      // telemetry: record AI_QUERY
      api.post('/ai/telemetry/', { event_type: 'AI_QUERY', payload: { question: q } }).catch(() => { });
    } catch {
      setChatHistory(h => [...h, { who: 'ai', text: 'Something went wrong. Please try again.' }]);
    }
    setChatLoading(false);
  };

  const demoPlacement = async () => {
    // Extract kcse and interests from provided data when available
    const payload = {
      kcse_mean_grade: data?.kcse_mean_grade || data?.kcse_grade || '',
      kcse_points: data?.kcse_points || null,
      areas_of_interest: data?.areas_of_interest || data?.interests || '',
    };
    try {
      setLoading(true); setError('');
      const r = await api.post('/students/ai-placement/', payload);
      const res = r.data;
      const text = `Recommendation: ${res.programme_name || res.programme} (${res.confidence}%). Reason: ${res.reason}`;
      setText(text);
      api.post('/ai/telemetry/', { event_type: 'AI_QUERY', payload: { demo: true, input: payload } }).catch(() => { });
    } catch (e) {
      setError('Demo placement unavailable.');
    }
    setLoading(false);
  };

  const contextLabels = {
    attendance: 'Attendance Advisor',
    results: 'Academic Advisor',
    finance: 'Finance Advisor',
    workshop: 'Workshop Advisor',
    enrolment: 'Enrolment Analyst',
    assessment: 'Assessment Analyst',
  };

  const statusText = loading
    ? 'Thinking...'
    : error
      ? 'Unavailable'
      : text
        ? 'Ready'
        : 'Waiting for data...';

  return (
    <div style={S.wrap(expanded)}>
      {/* Header — always visible, click to expand/collapse */}
      <div style={S.header} onClick={() => setExpanded(e => !e)}>
        <div style={S.avatar}>✦</div>
        <div style={{ flex: 1 }}>
          <div style={S.name}>SmartTVET AI · {contextLabels[context] || 'Advisor'}</div>
          <div style={S.status}>{statusText}</div>
        </div>
        <div style={{ fontSize: '0.7rem', color: '#6b7280' }}>{expanded ? '▲' : '▼'}</div>
      </div>

      {/* Body */}
      {expanded && (
        <div style={S.body}>
          {/* Loading animation */}
          {loading && (
            <div style={S.typing}>
              <span style={{ fontSize: '0.65rem', color: '#6b7280', marginRight: 6 }}>Generating insight</span>
              {['0s', '0.2s', '0.4s'].map((d, i) => <div key={i} style={S.dot(d)} />)}
            </div>
          )}

          {/* Error state */}
          {error && !loading && (
            <div style={{ padding: '10px 0', fontSize: '0.75rem', color: '#6b7280' }}>
              {error}
              <button onClick={generate} style={{ ...S.chatBtn, marginLeft: 10 }}>Retry</button>
              <button onClick={demoPlacement} style={{ ...S.chatBtn, marginLeft: 10 }}>Run Placement Demo</button>
            </div>
          )}

          {/* Main AI text */}
          {text && !loading && (
            <div style={S.text}>{text}</div>
          )}

          {/* Chat history (follow-up Q&A) */}
          {chatHistory.length > 0 && (
            <div style={S.chatWrap}>
              {chatHistory.map((msg, i) => (
                <div key={i} style={
                  msg.who === 'user'
                    ? S.userMsg
                    : { ...S.text, marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(139,92,246,0.1)' }
                }>
                  {msg.who === 'user' && <span style={{ fontWeight: 600, marginRight: 6 }}>You:</span>}
                  {msg.text}
                </div>
              ))}
              {chatLoading && (
                <div style={S.typing}>
                  {['0s', '0.2s', '0.4s'].map((d, i) => <div key={i} style={S.dot(d)} />)}
                </div>
              )}
            </div>
          )}

          {/* Follow-up input — only for students */}
          {role === 'student' && text && !loading && (
            <div style={{ ...S.chatWrap, marginTop: chatHistory.length > 0 ? 0 : 14 }}>
              <div style={{ fontSize: '0.6rem', color: '#6b7280', marginBottom: 6 }}>
                Ask a follow-up question
              </div>
              <input
                value={question}
                onChange={e => setQuestion(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && askFollowUp()}
                style={S.chatInp}
                placeholder="e.g. What jobs can I apply for with my EEE units?"
              />
              <button onClick={askFollowUp} disabled={chatLoading || !question.trim()} style={S.chatBtn}>
                {chatLoading ? 'Thinking...' : 'Ask →'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}