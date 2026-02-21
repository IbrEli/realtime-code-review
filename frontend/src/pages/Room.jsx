import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';
import api from '../services/api';
import CollabEditor from '../components/Editor/CollabEditor';
import CommentPanel from '../components/Comments/CommentPanel';
import DiffViewer from '../components/DiffViewer/DiffViewer';
import PrLoader from '../components/GitHub/PrLoader';
import RoomHeader from '../components/Room/RoomHeader';
import ParticipantList from '../components/Room/ParticipantList';

export default function Room() {
  const { id: roomId } = useParams();
  const { user } = useAuth();
  const { socket, connected } = useSocket();
  const navigate = useNavigate();

  const [room, setRoom] = useState(null);
  const [code, setCode] = useState('');
  const [comments, setComments] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [remoteCursors, setRemoteCursors] = useState({});
  const [prData, setPrData] = useState(null);
  const [activeTab, setActiveTab] = useState('editor');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const codeRef = useRef('');
  const socketRef = useRef(socket);

  // Keep ref in sync with current socket
  useEffect(() => { socketRef.current = socket; }, [socket]);

  // ── Load room + comments via HTTP ──────────────────────────────────────────
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [roomRes, commentsRes] = await Promise.all([
          api.get(`/api/rooms/${roomId}`),
          api.get(`/api/comments?roomId=${roomId}`),
        ]);

        const roomData = roomRes.data;
        setRoom(roomData);
        setCode(roomData.code_content || '');
        codeRef.current = roomData.code_content || '';
        setComments(commentsRes.data);

        // If room has a PR, fetch it too
        if (roomData.github_pr_url) {
          try {
            const prRes = await api.get(`/api/github/pr/${roomId}`);
            setPrData(prRes.data.pr_data);
          } catch {
            // No PR loaded yet – that's fine
          }
        }
      } catch (err) {
        if (err.response?.status === 404) {
          setError('Room not found.');
        } else {
          setError('Failed to load room.');
        }
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [roomId]);

  // ── Socket.io room events ──────────────────────────────────────────────────
  useEffect(() => {
    if (!socket || !room) return;

    socket.emit('join-room', roomId);

    socket.on('room-joined', ({ room: r, participants: ps }) => {
      setCode(r.code_content || '');
      codeRef.current = r.code_content || '';
      setParticipants(ps);
    });

    socket.on('participant-joined', (user) => {
      setParticipants((prev) => {
        if (prev.find((p) => p.id === user.id)) return prev;
        return [...prev, user];
      });
    });

    socket.on('participant-left', ({ id }) => {
      setParticipants((prev) => prev.filter((p) => p.id !== id));
      setRemoteCursors((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    });

    socket.on('code-updated', ({ content, userId }) => {
      if (userId !== user?.id) {
        codeRef.current = content;
        setCode(content);
      }
    });

    socket.on('cursor-updated', ({ userId, username, position }) => {
      if (userId !== user?.id) {
        setRemoteCursors((prev) => ({ ...prev, [userId]: { username, position } }));
      }
    });

    socket.on('comment-added', (comment) => {
      setComments((prev) => {
        if (prev.find((c) => c.id === comment.id)) return prev;
        return [...prev, comment];
      });
    });

    socket.on('comment-resolved', ({ commentId, resolved }) => {
      setComments((prev) =>
        prev.map((c) => (c.id === commentId ? { ...c, resolved } : c))
      );
    });

    socket.on('error', ({ message }) => {
      if (message === 'Room not found') navigate('/dashboard');
    });

    return () => {
      socket.emit('leave-room', roomId);
      socket.off('room-joined');
      socket.off('participant-joined');
      socket.off('participant-left');
      socket.off('code-updated');
      socket.off('cursor-updated');
      socket.off('comment-added');
      socket.off('comment-resolved');
      socket.off('error');
    };
  }, [socket, room, roomId, user?.id, navigate]);

  // ── Code change handler ────────────────────────────────────────────────────
  const handleCodeChange = useCallback(
    (newCode) => {
      codeRef.current = newCode;
      setCode(newCode);
      if (socketRef.current) {
        socketRef.current.emit('code-change', {
          roomId,
          content: newCode,
          version: Date.now(),
        });
      }
    },
    [roomId]
  );

  // ── Cursor change handler ──────────────────────────────────────────────────
  const handleCursorChange = useCallback(
    (position) => {
      if (socketRef.current) {
        socketRef.current.emit('cursor-move', { roomId, position });
      }
    },
    [roomId]
  );

  // ── Comment handlers ───────────────────────────────────────────────────────
  const handleAddComment = useCallback(
    async ({ line_number, content, parent_id }) => {
      try {
        const { data } = await api.post('/api/comments', {
          room_id: roomId,
          line_number,
          content,
          parent_id,
        });
        setComments((prev) => [...prev, data]);
        if (socketRef.current) {
          socketRef.current.emit('new-comment', { ...data, roomId });
        }
      } catch (err) {
        console.error('Failed to add comment:', err);
        throw err;
      }
    },
    [roomId]
  );

  const handleResolveComment = useCallback(async (commentId) => {
    try {
      const { data } = await api.patch(`/api/comments/${commentId}/resolve`);
      setComments((prev) =>
        prev.map((c) => (c.id === commentId ? { ...c, resolved: data.resolved } : c))
      );
      if (socketRef.current) {
        socketRef.current.emit('resolve-comment', {
          roomId,
          commentId,
          resolved: data.resolved,
        });
      }
    } catch (err) {
      console.error('Failed to resolve comment:', err);
    }
  }, [roomId]);

  const handleDeleteComment = useCallback(async (commentId) => {
    try {
      await api.delete(`/api/comments/${commentId}`);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      console.error('Failed to delete comment:', err);
    }
  }, []);

  const handlePrLoaded = useCallback((data) => {
    setPrData(data);
    setActiveTab('diff');
  }, []);

  // ── Render ─────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="loading-page">
        <div className="spinner" />
        <span>Joining room…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="loading-page">
        <p style={{ color: 'var(--danger)', marginBottom: '1rem' }}>{error}</p>
        <button className="btn btn-secondary" onClick={() => navigate('/dashboard')}>
          ← Back to Dashboard
        </button>
      </div>
    );
  }

  // All participants including ourselves (make sure we appear)
  const allParticipants = participants.some((p) => p.id === user?.id)
    ? participants
    : user
    ? [...participants, { id: user.id, username: user.username, email: user.email }]
    : participants;

  return (
    <div style={styles.layout}>
      {/* Top bar */}
      <RoomHeader
        room={room}
        participantCount={allParticipants.length}
        connected={connected}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />

      {/* Body */}
      <div style={styles.body}>
        {/* Main panel */}
        <div style={styles.mainPanel}>
          {activeTab === 'editor' && (
            <CollabEditor
              code={code}
              language={room?.language}
              onChange={handleCodeChange}
              onCursorChange={handleCursorChange}
              remoteCursors={remoteCursors}
            />
          )}
          {activeTab === 'diff' && <DiffViewer prData={prData} />}
          {activeTab === 'github' && (
            <div style={{ overflowY: 'auto', height: '100%' }}>
              <PrLoader
                roomId={roomId}
                onLoaded={handlePrLoaded}
                existingPrUrl={room?.github_pr_url}
              />
            </div>
          )}
        </div>

        {/* Comments sidebar */}
        <div style={styles.commentPane}>
          <CommentPanel
            comments={comments}
            onAdd={handleAddComment}
            onResolve={handleResolveComment}
            onDelete={handleDeleteComment}
            currentUserId={user?.id}
          />
        </div>

        {/* Participants sidebar */}
        <ParticipantList
          participants={allParticipants}
          currentUserId={user?.id}
        />
      </div>
    </div>
  );
}

const styles = {
  layout: {
    display: 'flex',
    flexDirection: 'column',
    height: '100vh',
    overflow: 'hidden',
    background: 'var(--bg-primary)',
  },
  body: {
    display: 'flex',
    flex: 1,
    overflow: 'hidden',
  },
  mainPanel: {
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  commentPane: {
    width: 320,
    flexShrink: 0,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  },
};
