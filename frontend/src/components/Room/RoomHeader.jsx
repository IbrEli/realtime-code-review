import React from 'react';
import { useNavigate } from 'react-router-dom';

const LANG_COLORS = {
  javascript: '#f7df1e', typescript: '#3178c6', python: '#3572a5',
  java: '#b07219', go: '#00add8', rust: '#dea584',
  cpp: '#f34b7d', ruby: '#cc342d', php: '#777bb4',
};

export default function RoomHeader({ room, participantCount, connected, activeTab, onTabChange }) {
  const navigate = useNavigate();
  const langColor = LANG_COLORS[room?.language] || '#8b949e';

  return (
    <header style={styles.header}>
      <div style={styles.left}>
        <button
          style={styles.backBtn}
          onClick={() => navigate('/dashboard')}
          title="Back to dashboard"
        >
          ← Back
        </button>

        <div style={styles.roomInfo}>
          <div style={styles.roomName}>
            <span
              style={{ width: 10, height: 10, borderRadius: '50%', background: langColor, flexShrink: 0 }}
            />
            <span style={styles.name}>{room?.name || 'Loading…'}</span>
          </div>
          {room?.description && (
            <span style={styles.desc}>{room.description}</span>
          )}
        </div>
      </div>

      {/* Tabs */}
      <nav style={styles.tabs}>
        {['editor', 'diff', 'github'].map((tab) => (
          <button
            key={tab}
            style={{
              ...styles.tabBtn,
              ...(activeTab === tab ? styles.tabActive : {}),
            }}
            onClick={() => onTabChange(tab)}
          >
            {tab === 'editor' && '📝 Editor'}
            {tab === 'diff' && '🔍 Diff'}
            {tab === 'github' && '🔗 GitHub'}
          </button>
        ))}
      </nav>

      {/* Status indicators */}
      <div style={styles.right}>
        <div style={styles.status}>
          <span
            style={{
              ...styles.statusDot,
              background: connected ? '#3fb950' : '#f85149',
            }}
          />
          <span style={styles.statusText}>{connected ? 'Live' : 'Reconnecting…'}</span>
        </div>

        <div style={styles.participants}>
          <span style={{ fontSize: '0.85rem' }}>👥</span>
          <span style={styles.participantCount}>{participantCount}</span>
        </div>

        {room?.language && (
          <span style={{ ...styles.langBadge, borderColor: langColor, color: langColor }}>
            {room.language}
          </span>
        )}
      </div>
    </header>
  );
}

const styles = {
  header: {
    height: 52,
    background: 'var(--bg-secondary)',
    borderBottom: '1px solid var(--border)',
    display: 'flex',
    alignItems: 'center',
    padding: '0 0.75rem',
    gap: '0.75rem',
    flexShrink: 0,
  },
  left: { display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: 0 },
  backBtn: {
    background: 'none',
    border: 'none',
    color: 'var(--text-muted)',
    cursor: 'pointer',
    fontSize: '0.8125rem',
    fontFamily: 'var(--font-sans)',
    padding: '0.25rem 0.5rem',
    borderRadius: 'var(--radius-sm)',
    flexShrink: 0,
    transition: 'color 0.15s',
  },
  roomInfo: { overflow: 'hidden', minWidth: 0 },
  roomName: { display: 'flex', alignItems: 'center', gap: '0.4rem' },
  name: { fontWeight: 600, fontSize: '0.9rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  desc: { fontSize: '0.75rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' },
  tabs: { display: 'flex', gap: '0.25rem', flexShrink: 0 },
  tabBtn: {
    background: 'none',
    border: 'none',
    borderRadius: 'var(--radius-md)',
    color: 'var(--text-muted)',
    cursor: 'pointer',
    fontFamily: 'var(--font-sans)',
    fontSize: '0.8125rem',
    fontWeight: 500,
    padding: '0.3rem 0.7rem',
    transition: 'all 0.15s',
  },
  tabActive: {
    background: 'var(--bg-tertiary)',
    color: 'var(--text-primary)',
  },
  right: { display: 'flex', alignItems: 'center', gap: '0.75rem', flexShrink: 0 },
  status: { display: 'flex', alignItems: 'center', gap: '0.35rem' },
  statusDot: { width: 8, height: 8, borderRadius: '50%' },
  statusText: { fontSize: '0.75rem', color: 'var(--text-secondary)' },
  participants: { display: 'flex', alignItems: 'center', gap: '0.25rem' },
  participantCount: { fontSize: '0.8125rem', fontWeight: 600 },
  langBadge: {
    border: '1px solid',
    borderRadius: 'var(--radius-sm)',
    fontSize: '0.75rem',
    fontWeight: 600,
    padding: '0.1rem 0.4rem',
    fontFamily: 'var(--font-mono)',
  },
};
