import React, { useState } from 'react';
import api from '../../services/api';

export default function PrLoader({ roomId, onLoaded, existingPrUrl }) {
  const [url, setUrl] = useState(existingPrUrl || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(!!existingPrUrl);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!url.trim()) return;

    const prPattern = /github\.com\/[^/]+\/[^/]+\/pull\/\d+/;
    if (!prPattern.test(url)) {
      setError('Please enter a valid GitHub PR URL (e.g. https://github.com/owner/repo/pull/42)');
      return;
    }

    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/api/github/pr', { pr_url: url, room_id: roomId });
      setSuccess(true);
      onLoaded(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load pull request. Check the URL and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <span style={styles.icon}>
          <svg height="16" width="16" viewBox="0 0 16 16" fill="currentColor">
            <path d="M5 3.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm0 2.122a2.25 2.25 0 10-1.5 0v.878A2.25 2.25 0 005.75 8.5h1.5v2.128a2.251 2.251 0 101.5 0V8.5h1.5a2.25 2.25 0 002.25-2.25v-.878a2.25 2.25 0 10-1.5 0v.878a.75.75 0 01-.75.75h-4.5A.75.75 0 015 6.25v-.878zm3.75 7.378a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm3-8.75a.75.75 0 11-1.5 0 .75.75 0 011.5 0z"/>
          </svg>
        </span>
        <h3 style={styles.title}>Load GitHub Pull Request</h3>
      </div>

      {success && (
        <div className="alert alert-success" style={{ marginBottom: '1rem' }}>
          ✓ Pull request loaded successfully. Switch to the Diff tab to view changes.
        </div>
      )}

      {error && (
        <div className="alert alert-error" style={{ marginBottom: '1rem' }}>{error}</div>
      )}

      <form onSubmit={handleSubmit} style={styles.form}>
        <div>
          <label htmlFor="pr-url">GitHub PR URL</label>
          <input
            id="pr-url"
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://github.com/owner/repo/pull/42"
            style={{ fontFamily: 'var(--font-mono)', fontSize: '0.875rem' }}
          />
          <p style={styles.hint}>
            Paste the URL of any public GitHub pull request. A GitHub token in the backend
            environment unlocks private repos and higher rate limits.
          </p>
        </div>

        <button
          type="submit"
          className="btn btn-primary"
          style={{ alignSelf: 'flex-start' }}
          disabled={loading || !url.trim()}
        >
          {loading ? (
            <>
              <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} />
              Loading PR…
            </>
          ) : (
            'Load Pull Request'
          )}
        </button>
      </form>

      <div style={styles.info}>
        <h4 style={styles.infoTitle}>How it works</h4>
        <ul style={styles.infoList}>
          <li>Fetches PR metadata and changed files from the GitHub API</li>
          <li>Displays a unified diff for each changed file</li>
          <li>Files and changes are visible to all room participants</li>
          <li>Leave inline comments on specific lines via the Comments panel</li>
        </ul>
      </div>
    </div>
  );
}

const styles = {
  container: {
    padding: '1.5rem',
    maxWidth: 600,
    display: 'flex',
    flexDirection: 'column',
    gap: '1.25rem',
  },
  header: { display: 'flex', alignItems: 'center', gap: '0.6rem' },
  icon: { color: 'var(--text-secondary)' },
  title: { fontSize: '1rem', fontWeight: 600 },
  form: { display: 'flex', flexDirection: 'column', gap: '1rem' },
  hint: {
    marginTop: '0.4rem',
    fontSize: '0.8125rem',
    color: 'var(--text-muted)',
    lineHeight: 1.5,
  },
  info: {
    background: 'var(--bg-tertiary)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius-md)',
    padding: '1rem',
  },
  infoTitle: { fontWeight: 600, fontSize: '0.875rem', marginBottom: '0.5rem' },
  infoList: {
    paddingLeft: '1.25rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.3rem',
    fontSize: '0.875rem',
    color: 'var(--text-secondary)',
    lineHeight: 1.6,
  },
};
