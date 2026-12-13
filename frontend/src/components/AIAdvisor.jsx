import { useState } from 'react';
import api from '../api';

const box = { background: '#fff', border: '1px solid #c4d7e9', borderRadius: 12, padding: 18, color: '#17324d', marginBottom: 16 };

export default function AIAdvisor() {
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async pageNumber => {
    const response = await api.get('/ai/conversations/', { params: { page: pageNumber } });
    setHistory(response.data);
    setPage(pageNumber);
  };

  const showHistory = async () => {
    setOpen(true); setBusy(true); setError('');
    try {
      await Promise.all([load(1), api.post('/ai/usage/')]);
    } catch (e) {
      setError('Could not load saved conversations or record the usage count. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async id => {
    if (!window.confirm('Delete this saved conversation?')) return;
    setBusy(true); setError('');
    try {
      await api.delete(`/ai/conversations/${id}/`);
      await load(1);
    } catch {
      setError('Could not delete or refresh conversations. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const changePage = async pageNumber => {
    setBusy(true); setError('');
    try {
      await load(pageNumber);
    } catch {
      setError('Could not load this page. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return <section style={box}>
    <h3>SmartTVET AI</h3>
    <p>The assistant is disabled while privacy and provider arrangements are reviewed. No conversations are sent to an AI provider.</p>
    <p>Saving a conversation will require your explicit choice. Saved conversations are private to your account, excluded from AI training, and scheduled for deletion after 90 days.</p>
    <p>Viewing saved conversations adds to a daily aggregate usage count without storing your account ID or chat content in that count.</p>
    <button type="button" disabled={busy} onClick={open ? () => setOpen(false) : showHistory}>
      {open ? 'Hide saved conversations' : 'View saved conversations'}
    </button>
    {open && <>
      {busy && <p>Loading...</p>}
      {error && <p role="alert">{error}</p>}
      {history && <>
        {!history.count && <p>No saved conversations.</p>}
        {history.results.map(chat => <article key={chat.id} style={{ borderTop: '1px solid #c4d7e9', marginTop: 12 }}>
          <h4>{chat.context} — {new Date(chat.created_at).toLocaleDateString()}</h4>
          {chat.messages.map((message, index) => <p key={index}><strong>{message.role === 'user' ? 'You' : 'Assistant'}:</strong> {message.text}</p>)}
          <button type="button" disabled={busy} onClick={() => remove(chat.id)}>Delete conversation</button>
        </article>)}
        {history.count > 0 && <p>
          <button type="button" disabled={busy || !history.previous} onClick={() => changePage(page - 1)}>Previous</button>{' '}
          Page {page}{' '}
          <button type="button" disabled={busy || !history.next} onClick={() => changePage(page + 1)}>Next</button>
        </p>}
      </>}
    </>}
  </section>;
}
