import React, { useState, useCallback } from 'react';
import { formatDistanceToNow } from 'date-fns';

export default function CommentPanel({ comments, onAdd, onResolve, onDelete, currentUserId }) {
  const [form, setForm] = useState({ line_number: '', content: '' });
  const [replyTo, setReplyTo] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [filter, setFilter] = useState('all'); // 'all' | 'open' | 'resolved'

  const grouped = comments.reduce((acc, c) => {
    if (!c.parent_id) {
      if (!acc[c.line_number]) acc[c.line_number] = [];
      acc[c.line_number].push({ ...c, replies: [] });
    }
    return acc;
  }, {});

  // Attach replies
  comments.forEach((c) => {
    if (c.parent_id) {
      Object.values(grouped).forEach((lineComments) => {
        const parent = lineComments.find((lc) => lc.id === c.parent_id);
        if (parent) parent.replies.push(c);
      });
    }
  });

  const filteredLines = Object.entries(grouped)
    .map(([line, cs]) => ({
      line: parseInt(line, 10),
      comments: cs.filter((c) => {
        if (filter === 'open') return !c.resolved;
        if (filter === 'resolved') return c.resolved;
        return true;
      }),
    }))
    .filter(({ comments: cs }) => cs.length > 0)
    .sort((a, b) => a.line - b.line);

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      const lineNum = parseInt(form.line_number, 10);
      if (!form.content.trim() || isNaN(lineNum) || lineNum < 1) return;
      setSubmitting(true);
      try {
        await onAdd({
          line_number: lineNum,
          content: form.content.trim(),
          parent_id: replyTo,
        });
        setForm({ line_number: replyTo ? form.line_number : '', content: '' });
        setReplyTo(null);
      } finally {
        setSubmitting(false);
      }
    },
    [form, replyTo, onAdd]
  );

  return (
    <div style={styles.panel}>
      {/* Header */}
      <div style={styles.header}>
        <span style={styles.title}>
          Comments
          <span style={styles.badge}>{comments.length}</span>
        </span>
        <div style={styles.filters}>
          {['all', 'open', 'resolved'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              style={{
                ...styles.filterBtn,
                ...(filter === f ? styles.filterActive : {}),
              }}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Comment list */}
      <div style={styles.list}>
        {filteredLines.length === 0 ? (
          <div style={styles.empty}>
            <p>💬</p>
            <p>No comments yet</p>
          </div>
        ) : (
          filteredLines.map(({ line, comments: lineComments }) => (
            <div key={line} style={styles.lineGroup}>
              <div style={styles.lineLabel}>Line {line}</div>
              {lineComments.map((comment) => (
                <CommentThread
                  key={comment.id}
                  comment={comment}
                  currentUserId={currentUserId}
                  onResolve={onResolve}
                  onDelete={onDelete}
                  onReply={(id, lineNum) => {
                    setReplyTo(id);
                    setForm((f) => ({ ...f, line_number: String(lineNum) }));
                  }}
                />
              ))}
            </div>
          ))
        )}
      </div>

      {/* Add comment form */}
      <form onSubmit={handleSubmit} style={styles.form}>
        {replyTo && (
          <div style={styles.replyBanner}>
            Replying to thread
            <button
              type="button"
              style={styles.cancelReply}
              onClick={() => { setReplyTo(null); setForm({ line_number: '', content: '' }); }}
            >
              ✕ Cancel
            </button>
          </div>
        )}
        <div style={styles.formRow}>
          <input
            type="number"
            min={1}
            placeholder="Line #"
            value={form.line_number}
            onChange={(e) => setForm((f) => ({ ...f, line_number: e.target.value }))}
            style={{ width: 80, flexShrink: 0 }}
            required
            disabled={!!replyTo}
          />
          <textarea
            placeholder="Add a comment…"
            value={form.content}
            onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
            rows={2}
            style={{ flex: 1, resize: 'none' }}
            required
          />
        </div>
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          style={{ alignSelf: 'flex-end' }}
          disabled={submitting}
        >
          {submitting ? 'Posting…' : replyTo ? 'Reply' : 'Comment'}
        </button>
      </form>
    </div>
  );
}

function CommentThread({ comment, currentUserId, onResolve, onDelete, onReply }) {
  const isAuthor = comment.user_id === currentUserId;

  return (
    <div style={{ ...styles.comment, ...(comment.resolved ? styles.resolved : {}) }}>
      <div style={styles.commentHeader}>
        <div style={styles.commentAvatar}>
          {comment.username?.[0]?.toUpperCase()}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={styles.commentMeta}>
            <span style={styles.commentAuthor}>{comment.username}</span>
            <span style={styles.commentTime}>
              {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
            </span>
            {comment.resolved && <span className="badge badge-green">resolved</span>}
          </div>
          <p style={styles.commentContent}>{comment.content}</p>
          <div style={styles.commentActions}>
            <button
              style={styles.actionBtn}
              onClick={() => onReply(comment.id, comment.line_number)}
            >
              Reply
            </button>
            <button style={styles.actionBtn} onClick={() => onResolve(comment.id)}>
              {comment.resolved ? 'Reopen' : 'Resolve'}
            </button>
            {isAuthor && (
              <button
                style={{ ...styles.actionBtn, color: 'var(--danger)' }}
                onClick={() => onDelete(comment.id)}
              >
                Delete
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Replies */}
      {comment.replies?.map((reply) => (
        <div key={reply.id} style={styles.reply}>
          <div style={{ ...styles.commentAvatar, width: 24, height: 24, fontSize: '0.7rem' }}>
            {reply.username?.[0]?.toUpperCase()}
          </div>
          <div style={{ flex: 1 }}>
            <div style={styles.commentMeta}>
              <span style={styles.commentAuthor}>{reply.username}</span>
              <span style={styles.commentTime}>
                {formatDistanceToNow(new Date(reply.created_at), { addSuffix: true })}
              </span>
            </div>
            <p style={styles.commentContent}>{reply.content}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

const styles = {
  panel: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    background: 'var(--bg-secondary)',
    borderLeft: '1px solid var(--border)',
    overflow: 'hidden',
  },
  header: {
    padding: '0.75rem 1rem',
    borderBottom: '1px solid var(--border)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexShrink: 0,
  },
  title: {
    fontWeight: 600,
    fontSize: '0.875rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
  },
  badge: {
    background: 'var(--bg-tertiary)',
    borderRadius: '10px',
    padding: '0 0.4rem',
    fontSize: '0.75rem',
    color: 'var(--text-secondary)',
  },
  filters: { display: 'flex', gap: '0.25rem' },
  filterBtn: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    fontSize: '0.75rem',
    padding: '0.2rem 0.5rem',
    borderRadius: 'var(--radius-sm)',
    color: 'var(--text-muted)',
    fontFamily: 'var(--font-sans)',
    transition: 'all 0.15s',
  },
  filterActive: {
    background: 'var(--bg-tertiary)',
    color: 'var(--text-primary)',
  },
  list: { flex: 1, overflowY: 'auto', padding: '0.75rem' },
  empty: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '2rem',
    color: 'var(--text-muted)',
    fontSize: '0.875rem',
    gap: '0.5rem',
    textAlign: 'center',
  },
  lineGroup: { marginBottom: '1rem' },
  lineLabel: {
    fontSize: '0.75rem',
    color: 'var(--accent)',
    fontFamily: 'var(--font-mono)',
    fontWeight: 600,
    marginBottom: '0.4rem',
    padding: '0.2rem 0.5rem',
    background: 'rgba(88,166,255,0.08)',
    borderRadius: 'var(--radius-sm)',
    display: 'inline-block',
  },
  comment: {
    background: 'var(--bg-tertiary)',
    borderRadius: 'var(--radius-md)',
    padding: '0.75rem',
    marginBottom: '0.5rem',
    border: '1px solid var(--border)',
  },
  resolved: { opacity: 0.6 },
  commentHeader: { display: 'flex', gap: '0.5rem' },
  commentAvatar: {
    width: 28, height: 28,
    borderRadius: '50%',
    background: 'var(--accent-muted)',
    color: '#fff',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '0.75rem',
    fontWeight: 700,
    flexShrink: 0,
  },
  commentMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    marginBottom: '0.25rem',
    flexWrap: 'wrap',
  },
  commentAuthor: { fontWeight: 600, fontSize: '0.8125rem' },
  commentTime: { fontSize: '0.75rem', color: 'var(--text-muted)' },
  commentContent: { fontSize: '0.875rem', lineHeight: 1.5, color: 'var(--text-primary)' },
  commentActions: { display: 'flex', gap: '0.75rem', marginTop: '0.4rem' },
  actionBtn: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
    fontFamily: 'var(--font-sans)',
    padding: 0,
    transition: 'color 0.15s',
  },
  reply: {
    display: 'flex',
    gap: '0.4rem',
    marginTop: '0.5rem',
    paddingLeft: '0.5rem',
    borderLeft: '2px solid var(--border)',
  },
  form: {
    borderTop: '1px solid var(--border)',
    padding: '0.75rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.5rem',
    flexShrink: 0,
  },
  formRow: { display: 'flex', gap: '0.5rem', alignItems: 'flex-start' },
  replyBanner: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    background: 'rgba(88,166,255,0.1)',
    border: '1px solid rgba(88,166,255,0.3)',
    borderRadius: 'var(--radius-sm)',
    padding: '0.3rem 0.6rem',
    fontSize: '0.8125rem',
    color: 'var(--accent)',
  },
  cancelReply: {
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    color: 'var(--text-muted)',
    fontSize: '0.75rem',
    fontFamily: 'var(--font-sans)',
  },
};
