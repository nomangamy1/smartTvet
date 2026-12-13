import { useEffect, useState } from 'react';
import api from '../api';

export default function UnitCompletion({ selection, isStudent }) {
  const [completion, setCompletion] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const url = `/learning/workspaces/${selection}/completion/`;

  useEffect(() => {
    let active = true;
    api.get(url).then(response => {
      if (active) setCompletion(response.data);
    }).catch(() => { if (active) setError('Unable to load unit completion.'); });
    return () => { active = false; };
  }, [url]);

  const update = async () => {
    setBusy(true); setError('');
    try {
      const response = await api.post(url, { completed: !completion.completed });
      setCompletion(response.data);
    } catch (error) {
      setError(error.response?.data?.detail || 'Unable to update unit completion.');
    } finally { setBusy(false); }
  };

  return <div>
    {error && <p role="alert">{error}</p>}
    {completion && <>
      <p>Unit status: <strong>{completion.completed ? 'Marked complete' : 'Not marked complete'}</strong>
        {completion.updated_at && <> · {completion.updated_by} · {new Date(completion.updated_at).toLocaleString()}</>}</p>
      <p>This marker applies to the class unit, not an individual result. Students can upload evidence at any time.</p>
      {!isStudent && <button type="button" disabled={busy} onClick={update}>
        {completion.completed ? 'Reopen unit' : 'Mark unit complete'}
      </button>}
    </>}
  </div>;
}
