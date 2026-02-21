import React from 'react';

const COLORS = [
  '#ff6b6b', '#ffd93d', '#6bcb77', '#4d96ff',
  '#c77dff', '#ff9a3c', '#00f5d4', '#fb5607',
];

const getColor = (userId) => {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return COLORS[Math.abs(hash) % COLORS.length];
};

export default function ParticipantList({ participants, currentUserId }) {
  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <span style={styles.title}>Online</span>
        <span style={styles.count}>{participants.length}</span>
      </div>
      <div style={styles.list}>
        {participants.map((p) => {
          const color = getColor(p.id);
          const isMe = p.id === currentUserId;
          return (
            <div key={p.id} style={styles.item} title={p.email || p.username}>
              <div style={{ ...styles.avatar, background: color }}>
                {p.username[0].toUpperCase()}
              </div>
              <div style={styles.info}>
                <span style={styles.username}>
                  {p.username}
                  {isMe && <span style={styles.youBadge}>you</span>}
                </span>
                <span style={styles.activeDot} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const styles = {
  container: {
    width: 200,
    background: 'var(--bg-secondary)',
    borderLeft: '1px solid var(--border)',
    display: 'flex',
    flexDirection: 'column',
    flexShrink: 0,
  },
  header: {
    padding: '0.6rem 0.75rem',
    borderBottom: '1px solid var(--border)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: { fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' },
  count: {
    background: 'var(--bg-tertiary)',
    borderRadius: '10px',
    padding: '0.1rem 0.45rem',
    fontSize: '0.75rem',
    fontWeight: 600,
    color: 'var(--text-secondary)',
  },
  list: { padding: '0.5rem', overflowY: 'auto', flex: 1 },
  item: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '0.4rem 0.25rem',
    borderRadius: 'var(--radius-sm)',
  },
  avatar: {
    width: 28, height: 28,
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#000',
    fontSize: '0.75rem',
    fontWeight: 700,
    flexShrink: 0,
  },
  info: { display: 'flex', alignItems: 'center', gap: '0.35rem', flex: 1, minWidth: 0 },
  username: {
    fontSize: '0.8125rem',
    fontWeight: 500,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    display: 'flex',
    alignItems: 'center',
    gap: '0.3rem',
  },
  youBadge: {
    fontSize: '0.65rem',
    background: 'rgba(88,166,255,0.15)',
    color: 'var(--accent)',
    padding: '0.05rem 0.3rem',
    borderRadius: '4px',
    fontWeight: 600,
  },
  activeDot: {
    width: 6, height: 6,
    borderRadius: '50%',
    background: '#3fb950',
    flexShrink: 0,
  },
};
