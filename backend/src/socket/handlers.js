const db = require('../db');

const registerHandlers = (io, socket) => {
  const { user } = socket;

  // ─── Join Room ────────────────────────────────────────────────────────────
  socket.on('join-room', async (roomId) => {
    try {
      const roomResult = await db.query(
        'SELECT id, name, code_content, language FROM rooms WHERE id = $1 AND is_active = true',
        [roomId]
      );

      if (roomResult.rows.length === 0) {
        socket.emit('error', { message: 'Room not found' });
        return;
      }

      socket.join(roomId);

      const participantsResult = await db.query(
        `SELECT u.id, u.username
         FROM room_participants rp
         JOIN users u ON rp.user_id = u.id
         WHERE rp.room_id = $1`,
        [roomId]
      );

      socket.emit('room-joined', {
        room: roomResult.rows[0],
        participants: participantsResult.rows,
      });

      socket.to(roomId).emit('participant-joined', {
        id: user.id,
        username: user.username,
      });
    } catch (err) {
      console.error('join-room error:', err);
      socket.emit('error', { message: 'Failed to join room' });
    }
  });

  // ─── Leave Room ───────────────────────────────────────────────────────────
  socket.on('leave-room', (roomId) => {
    socket.leave(roomId);
    socket.to(roomId).emit('participant-left', {
      id: user.id,
      username: user.username,
    });
  });

  // ─── Code Change ──────────────────────────────────────────────────────────
  socket.on('code-change', async ({ roomId, content, version }) => {
    try {
      await db.query(
        'UPDATE rooms SET code_content = $1, updated_at = NOW() WHERE id = $2',
        [content, roomId]
      );

      socket.to(roomId).emit('code-updated', {
        content,
        version,
        userId: user.id,
        username: user.username,
      });
    } catch (err) {
      console.error('code-change error:', err);
    }
  });

  // ─── Cursor Move ──────────────────────────────────────────────────────────
  socket.on('cursor-move', ({ roomId, position }) => {
    socket.to(roomId).emit('cursor-updated', {
      userId: user.id,
      username: user.username,
      position,
    });
  });

  // ─── New Comment (real-time broadcast) ────────────────────────────────────
  socket.on('new-comment', (comment) => {
    const { roomId } = comment;
    socket.to(roomId).emit('comment-added', comment);
  });

  // ─── Resolve Comment ──────────────────────────────────────────────────────
  socket.on('resolve-comment', ({ roomId, commentId, resolved }) => {
    socket.to(roomId).emit('comment-resolved', { commentId, resolved });
  });

  // ─── Disconnect ───────────────────────────────────────────────────────────
  socket.on('disconnect', () => {
    socket.rooms.forEach((roomId) => {
      if (roomId !== socket.id) {
        socket.to(roomId).emit('participant-left', {
          id: user.id,
          username: user.username,
        });
      }
    });
  });
};

module.exports = { registerHandlers };
