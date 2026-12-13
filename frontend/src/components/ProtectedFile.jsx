import { useState } from 'react';
import api from '../api';

export default function ProtectedFile({ path, name }) {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const download = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get(path, { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = name || 'download';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError('Unable to download this file. Check your access and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <span>
      <button type="button" onClick={download} disabled={loading}>
        {loading ? 'Downloading...' : 'Download file'}
      </button>
      {error && <span role="alert">{error}</span>}
    </span>
  );
}
