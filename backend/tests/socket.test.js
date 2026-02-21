const { registerHandlers } = require('../src/socket/handlers');

jest.mock('../src/db', () => ({ query: jest.fn() }));
const db = require('../src/db');

const ROOM_ID = 'room-uuid-1';
const USER = { id: 'user-uuid-1', username: 'testuser' };

const buildSocket = () => {
  const handlers = {};
  const toEmitMock = jest.fn();
  const toMock = jest.fn(() => ({ emit: toEmitMock }));

  const socket = {
    user: USER,
    id: 'socket-id-1',
    rooms: new Set(['socket-id-1']),
    join: jest.fn((room) => socket.rooms.add(room)),
    leave: jest.fn((room) => socket.rooms.delete(room)),
    emit: jest.fn(),
    to: toMock,
    on: jest.fn((event, handler) => {
      handlers[event] = handler;
    }),
  };

  return { socket, handlers, toMock, toEmitMock };
};

describe('Socket Handlers', () => {
  let socket, handlers, toMock, toEmitMock, io;

  beforeEach(() => {
    jest.clearAllMocks();
    ({ socket, handlers, toMock, toEmitMock } = buildSocket());
    io = { to: jest.fn(() => ({ emit: jest.fn() })) };
    registerHandlers(io, socket);
  });

  describe('join-room', () => {
    it('joins the room and emits room-joined', async () => {
      db.query
        .mockResolvedValueOnce({
          rows: [{ id: ROOM_ID, name: 'Room', code_content: '', language: 'javascript' }],
        })
        .mockResolvedValueOnce({
          rows: [{ id: USER.id, username: USER.username }],
        });

      await handlers['join-room'](ROOM_ID);

      expect(socket.join).toHaveBeenCalledWith(ROOM_ID);
      expect(socket.emit).toHaveBeenCalledWith('room-joined', expect.objectContaining({
        room: expect.any(Object),
        participants: expect.any(Array),
      }));
      expect(toMock).toHaveBeenCalledWith(ROOM_ID);
      expect(toEmitMock).toHaveBeenCalledWith('participant-joined', expect.objectContaining({
        id: USER.id,
        username: USER.username,
      }));
    });

    it('emits error when room not found', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });

      await handlers['join-room']('nonexistent-room');

      expect(socket.join).not.toHaveBeenCalled();
      expect(socket.emit).toHaveBeenCalledWith('error', { message: 'Room not found' });
    });

    it('emits error on database failure', async () => {
      db.query.mockRejectedValueOnce(new Error('DB error'));

      await handlers['join-room'](ROOM_ID);

      expect(socket.emit).toHaveBeenCalledWith('error', { message: 'Failed to join room' });
    });
  });

  describe('leave-room', () => {
    it('leaves the room and notifies others', () => {
      handlers['leave-room'](ROOM_ID);

      expect(socket.leave).toHaveBeenCalledWith(ROOM_ID);
      expect(toMock).toHaveBeenCalledWith(ROOM_ID);
      expect(toEmitMock).toHaveBeenCalledWith('participant-left', {
        id: USER.id,
        username: USER.username,
      });
    });
  });

  describe('code-change', () => {
    it('persists code and broadcasts to room', async () => {
      db.query.mockResolvedValueOnce({ rows: [] });

      await handlers['code-change']({ roomId: ROOM_ID, content: 'const x = 1;', version: 2 });

      expect(db.query).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE rooms'),
        ['const x = 1;', ROOM_ID]
      );
      expect(toMock).toHaveBeenCalledWith(ROOM_ID);
      expect(toEmitMock).toHaveBeenCalledWith('code-updated', expect.objectContaining({
        content: 'const x = 1;',
        version: 2,
        userId: USER.id,
        username: USER.username,
      }));
    });

    it('handles database error gracefully without throwing', async () => {
      db.query.mockRejectedValueOnce(new Error('DB error'));

      await expect(
        handlers['code-change']({ roomId: ROOM_ID, content: 'code', version: 1 })
      ).resolves.not.toThrow();
    });
  });

  describe('cursor-move', () => {
    it('broadcasts cursor position to room', () => {
      const position = { lineNumber: 10, column: 5 };
      handlers['cursor-move']({ roomId: ROOM_ID, position });

      expect(toMock).toHaveBeenCalledWith(ROOM_ID);
      expect(toEmitMock).toHaveBeenCalledWith('cursor-updated', {
        userId: USER.id,
        username: USER.username,
        position,
      });
    });
  });

  describe('new-comment', () => {
    it('broadcasts new comment to room', () => {
      const comment = { roomId: ROOM_ID, id: 'c-1', content: 'Looks good', line_number: 3 };
      handlers['new-comment'](comment);

      expect(toMock).toHaveBeenCalledWith(ROOM_ID);
      expect(toEmitMock).toHaveBeenCalledWith('comment-added', comment);
    });
  });

  describe('resolve-comment', () => {
    it('broadcasts comment resolution to room', () => {
      handlers['resolve-comment']({ roomId: ROOM_ID, commentId: 'c-1', resolved: true });

      expect(toMock).toHaveBeenCalledWith(ROOM_ID);
      expect(toEmitMock).toHaveBeenCalledWith('comment-resolved', {
        commentId: 'c-1',
        resolved: true,
      });
    });
  });

  describe('disconnect', () => {
    it('notifies all rooms when user disconnects', () => {
      socket.rooms.add(ROOM_ID);
      socket.rooms.add('another-room');

      handlers['disconnect']();

      // Called for each room that is not the socket's own id
      expect(toMock).toHaveBeenCalledWith(ROOM_ID);
      expect(toMock).toHaveBeenCalledWith('another-room');
      expect(toEmitMock).toHaveBeenCalledWith('participant-left', {
        id: USER.id,
        username: USER.username,
      });
    });

    it('does not emit for the socket own id room', () => {
      // only the socket's own id in rooms set
      handlers['disconnect']();
      expect(toMock).not.toHaveBeenCalled();
    });
  });
});
