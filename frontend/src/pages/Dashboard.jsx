import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

const LANG_LABELS = {
  javascript: 'JS', typescript: 'TS', python: 'PY', java: 'Java',
  go: 'Go', rust: 'Rust', cpp: 'C++', c: 'C', ruby: 'Ruby',
  php: 'PHP', swift: 'Swift', kotlin: 'Kotlin', css: 'CSS', html: 'HTML', sql: 'SQL',
};

const LANG_COLORS = {
  javascript: '#f7df1e', typescript: '#3178c6', python: '#3572a5',
  java: '#b07219', go: '#00add8', rust: '#dea584',
  cpp: '#f34b7d', ruby: '#cc342d', php: '#777bb4',
};

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', language: 'javascript' });
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const fetchRooms = useCallback(async () => {
    try {
      const { data } = await api.get('/api/rooms');
      setRooms(data);
    } catch {
      setError('Failed to load rooms.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchRooms(); }, [fetchRooms]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setCreating(true);
    try {
      const { data } = await api.post('/api/rooms', form);
      navigate(`/room/${data.id}`);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create room.');
      setCreating(false);
    }
  };

  const handleJoin = async (roomId) => {
    try {
      await api.post(`/api/rooms/${roomId}/join`);
      navigate(`/room/${roomId}`);
    } catch {
      navigate(`/room/${roomId}`);
    }
  };

  return (
    <div style={styles.layout}>
      {/* Sidebar */}
      <aside style={styles.sidebar}>
        <div style={styles.sidebarLogo}>
          <span style={{ fontSize: '1.4rem' }}>⚡</span>
          <span style={styles.sidebarTitle}>CodeReview</span>
        </div>
        <div style={styles.sidebarUser}>
          <div style={styles.avatar}>{user?.username?.[0]?.toUpperCase()}</div>
          <div>
            <div style={styles.username}>{user?.username}</div>
            <div style={styles.userEmail}>{user?.email}</div>
          </div>
        </div>
        <button className="btn btn-danger btn-sm" onClick={logout} style={{ marginTop: 'auto' }}>
          Sign out
        </button>
      </aside>

      {/* Main content */}
      <main style={styles.main}>
        <div style={styles.header}>
          <div>
            <h1 style={styles.h1}>Review Rooms</h1>
            <p style={styles.subtitle}>Join an existing room or create a new one to start reviewing.</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            + New Room
          </button>
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: '1.5rem' }}>{error}</div>
        )}

        {loading ? (
          <div style={styles.centered}><div className="spinner" /></div>
        ) : rooms.length === 0 ? (
          <div style={styles.empty}>
            <p style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>🚀</p>
            <p style={{ color: 'var(--text-secondary)' }}>No rooms yet. Create the first one!</p>
          </div>
        ) : (
          <div style={styles.grid}>
            {rooms.map((room) => (
              <RoomCard key={room.id} room={room} onJoin={handleJoin} userId={user?.id} />
            ))}
          </div>
        )}
      </main>

      {/* Create Room Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Create a New Room</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label htmlFor="room-name">Room name *</label>
                <input
                  id="room-name"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Auth refactor review"
                  required
                  maxLength={100}
                />
              </div>
              <div>
                <label htmlFor="room-desc">Description</label>
                <textarea
                  id="room-desc"
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="What are you reviewing?"
                  rows={3}
                  maxLength={500}
                  style={{ resize: 'vertical' }}
                />
              </div>
              <div>
                <label htmlFor="room-lang">Language</label>
                <select
                  id="room-lang"
                  value={form.language}
                  onChange={(e) => setForm((f) => ({ ...f, language: e.target.value }))}
                >
                  {Object.keys(LANG_LABELS).map((l) => (
                    <option key={l} value={l}>{LANG_LABELS[l]} — {l}</option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
                <button type="button" className="btn btn-secondary" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" style={{ flex: 1, justifyContent: 'center' }} disabled={creating}>
                  {creating ? 'Creating…' : 'Create Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function RoomCard({ room, onJoin, userId }) {
  const isOwner = room.owner_id === userId;
  const langColor = LANG_COLORS[room.language] || '#8b949e';
  const langLabel = LANG_LABELS[room.language] || room.language;

  return (
    <div style={styles.card}>
      <div style={styles.cardHeader}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span
            style={{
              width: 10, height: 10, borderRadius: '50%',
              background: langColor, flexShrink: 0,
            }}
          />
          <span style={styles.cardLang}>{langLabel}</span>
          {isOwner && <span className="badge badge-blue">owner</span>}
        </div>
        <span style={styles.cardParticipants}>👥 {room.participant_count}</span>
      </div>

      <h3 style={styles.cardName}>{room.name}</h3>
      {room.description && (
        <p style={styles.cardDesc}>{room.description}</p>
      )}
      {room.github_pr_url && (
        <p style={styles.cardPr}>
          🔗 PR linked
        </p>
      )}

      <div style={styles.cardFooter}>
        <span style={styles.cardTime}>
          {formatDistanceToNow(new Date(room.created_at), { addSuffix: true })}
        </span>
        <button
          className="btn btn-primary btn-sm"
          onClick={() => onJoin(room.id)}
        >
          Join →
        </button>
      </div>
    </div>
  );
}

const styles = {
  layout: { display: 'flex', minHeight: '100vh' },
  sidebar: {
    width: 240,
    flexShrink: 0,
    background: 'var(--bg-secondary)',
    borderRight: '1px solid var(--border)',
    padding: '1.5rem 1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
  },
  sidebarLogo: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  },
  sidebarTitle: { fontSize: '1.1rem', fontWeight: 700 },
  sidebarUser: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    padding: '0.75rem',
    background: 'var(--bg-tertiary)',
    borderRadius: 'var(--radius-md)',
  },
  avatar: {
    width: 36, height: 36,
    borderRadius: '50%',
    background: 'var(--accent-muted)',
    color: '#fff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 700,
    fontSize: '0.9rem',
    flexShrink: 0,
  },
  username: { fontWeight: 600, fontSize: '0.875rem' },
  userEmail: { fontSize: '0.75rem', color: 'var(--text-muted)', wordBreak: 'break-all' },
  main: { flex: 1, padding: '2rem', overflowY: 'auto' },
  header: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: '2rem',
    gap: '1rem',
  },
  h1: { fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' },
  subtitle: { color: 'var(--text-secondary)', fontSize: '0.9rem' },
  centered: { display: 'flex', justifyContent: 'center', padding: '4rem 0' },
  empty: { textAlign: 'center', padding: '4rem 0' },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
    gap: '1rem',
  },
  card: {
    background: 'var(--bg-secondary)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius-lg)',
    padding: '1.25rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
    transition: 'border-color 0.15s',
    cursor: 'default',
  },
  cardHeader: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
  cardLang: { fontSize: '0.8125rem', color: 'var(--text-secondary)', fontWeight: 500 },
  cardParticipants: { fontSize: '0.8125rem', color: 'var(--text-muted)' },
  cardName: { fontSize: '1rem', fontWeight: 600, lineHeight: 1.3 },
  cardDesc: { fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.5 },
  cardPr: { fontSize: '0.8125rem', color: 'var(--accent)' },
  cardFooter: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto' },
  cardTime: { fontSize: '0.75rem', color: 'var(--text-muted)' },
};
