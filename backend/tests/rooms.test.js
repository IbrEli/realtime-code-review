const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');

jest.mock('../src/db', () => ({ query: jest.fn() }));
const db = require('../src/db');

const OWNER_ID = 'd9428888-122b-4fe9-8ca4-1e5aeb3e1d3c';
const OTHER_ID = '5f4dcc3b-5aa7-4ca9-92b6-7b1e5c8a9b0c';
const ROOM_ID = 'e3d70147-6b2a-4c1c-af27-3d50c29e8b5a';

const makeToken = (id = OWNER_ID, username = 'owner') =>
  jwt.sign({ id, username, email: `${username}@test.com` }, process.env.JWT_SECRET, { expiresIn: '1h' });

const ownerToken = makeToken(OWNER_ID, 'owner');
const otherToken = makeToken(OTHER_ID, 'other');

const mockRoom = {
  id: ROOM_ID,
  name: 'Test Room',
  description: 'A test room',
  owner_id: OWNER_ID,
  language: 'javascript',
  code_content: '',
  is_active: true,
  github_pr_url: null,
  github_pr_data: null,
  created_at: new Date(),
  updated_at: new Date(),
};

describe('GET /api/rooms', () => {
  beforeEach(() => jest.resetAllMocks());

  it('200 – lists all active rooms', async () => {
    db.query.mockResolvedValueOnce({
      rows: [{ ...mockRoom, owner_username: 'owner', participant_count: 1 }],
    });
    const res = await request(app).get('/api/rooms').set('Authorization', `Bearer ${ownerToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body[0].name).toBe('Test Room');
  });

  it('401 – rejects unauthenticated requests', async () => {
    const res = await request(app).get('/api/rooms');
    expect(res.status).toBe(401);
  });

  it('500 – handles database error', async () => {
    db.query.mockRejectedValueOnce(new Error('DB error'));
    const res = await request(app).get('/api/rooms').set('Authorization', `Bearer ${ownerToken}`);
    expect(res.status).toBe(500);
  });
});

describe('POST /api/rooms', () => {
  beforeEach(() => jest.resetAllMocks());

  it('201 – creates a room', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [mockRoom] })   // INSERT room
      .mockResolvedValueOnce({ rows: [] });            // INSERT participant

    const res = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Test Room', description: 'A test room', language: 'javascript' });

    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Test Room');
  });

  it('201 – creates a room with default language', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [mockRoom] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Test Room' });

    expect(res.status).toBe(201);
  });

  it('400 – rejects empty name', async () => {
    const res = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: '' });
    expect(res.status).toBe(400);
  });

  it('400 – rejects invalid language', async () => {
    const res = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Room', language: 'cobol' });
    expect(res.status).toBe(400);
  });

  it('401 – rejects unauthenticated requests', async () => {
    const res = await request(app).post('/api/rooms').send({ name: 'Room' });
    expect(res.status).toBe(401);
  });

  it('500 – handles database error', async () => {
    db.query.mockRejectedValueOnce(new Error('DB error'));
    const res = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Room' });
    expect(res.status).toBe(500);
  });
});

describe('GET /api/rooms/:id', () => {
  beforeEach(() => jest.resetAllMocks());

  it('200 – returns room details', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ ...mockRoom, owner_username: 'owner' }] });
    const res = await request(app)
      .get(`/api/rooms/${ROOM_ID}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(ROOM_ID);
  });

  it('404 – returns 404 for unknown room', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app)
      .get(`/api/rooms/nonexistent-uuid`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(res.status).toBe(404);
  });

  it('401 – rejects unauthenticated request', async () => {
    const res = await request(app).get(`/api/rooms/${ROOM_ID}`);
    expect(res.status).toBe(401);
  });

  it('500 – handles database error', async () => {
    db.query.mockRejectedValueOnce(new Error('DB error'));
    const res = await request(app)
      .get(`/api/rooms/${ROOM_ID}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(res.status).toBe(500);
  });
});

describe('PUT /api/rooms/:id', () => {
  beforeEach(() => jest.resetAllMocks());

  it('200 – owner can update room', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [mockRoom] })          // SELECT
      .mockResolvedValueOnce({ rows: [{ ...mockRoom, name: 'Updated' }] }); // UPDATE

    const res = await request(app)
      .put(`/api/rooms/${ROOM_ID}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Updated' });

    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Updated');
  });

  it('200 – returns unchanged room when no fields provided', async () => {
    db.query.mockResolvedValueOnce({ rows: [mockRoom] });

    const res = await request(app)
      .put(`/api/rooms/${ROOM_ID}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({});

    expect(res.status).toBe(200);
  });

  it('200 – can update multiple fields including code_content', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [mockRoom] })
      .mockResolvedValueOnce({ rows: [{ ...mockRoom, language: 'python', code_content: 'print("hi")' }] });

    const res = await request(app)
      .put(`/api/rooms/${ROOM_ID}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ language: 'python', code_content: 'print("hi")' });

    expect(res.status).toBe(200);
  });

  it('403 – non-owner cannot update room', async () => {
    db.query.mockResolvedValueOnce({ rows: [mockRoom] });

    const res = await request(app)
      .put(`/api/rooms/${ROOM_ID}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ name: 'Hacked' });

    expect(res.status).toBe(403);
  });

  it('404 – returns 404 for unknown room', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .put(`/api/rooms/nonexistent`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Updated' });

    expect(res.status).toBe(404);
  });

  it('400 – rejects invalid language', async () => {
    const res = await request(app)
      .put(`/api/rooms/${ROOM_ID}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ language: 'fortran' });
    expect(res.status).toBe(400);
  });

  it('401 – rejects unauthenticated request', async () => {
    const res = await request(app)
      .put(`/api/rooms/${ROOM_ID}`)
      .send({ name: 'Updated' });
    expect(res.status).toBe(401);
  });

  it('500 – handles database error', async () => {
    db.query.mockRejectedValueOnce(new Error('DB error'));

    const res = await request(app)
      .put(`/api/rooms/${ROOM_ID}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ name: 'Updated' });

    expect(res.status).toBe(500);
  });
});

describe('DELETE /api/rooms/:id', () => {
  beforeEach(() => jest.resetAllMocks());

  it('200 – owner can delete room', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [mockRoom] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .delete(`/api/rooms/${ROOM_ID}`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/deleted/i);
  });

  it('403 – non-owner cannot delete room', async () => {
    db.query.mockResolvedValueOnce({ rows: [mockRoom] });

    const res = await request(app)
      .delete(`/api/rooms/${ROOM_ID}`)
      .set('Authorization', `Bearer ${otherToken}`);

    expect(res.status).toBe(403);
  });

  it('404 – returns 404 for unknown room', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .delete(`/api/rooms/nonexistent`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(404);
  });

  it('401 – rejects unauthenticated request', async () => {
    const res = await request(app).delete(`/api/rooms/${ROOM_ID}`);
    expect(res.status).toBe(401);
  });

  it('500 – handles database error', async () => {
    db.query.mockRejectedValueOnce(new Error('DB error'));

    const res = await request(app)
      .delete(`/api/rooms/${ROOM_ID}`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(500);
  });
});

describe('POST /api/rooms/:id/join', () => {
  beforeEach(() => jest.resetAllMocks());

  it('200 – user can join a room', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [mockRoom] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .post(`/api/rooms/${ROOM_ID}/join`)
      .set('Authorization', `Bearer ${otherToken}`);

    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/joined/i);
  });

  it('404 – returns 404 for inactive/unknown room', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .post(`/api/rooms/nonexistent/join`)
      .set('Authorization', `Bearer ${otherToken}`);

    expect(res.status).toBe(404);
  });

  it('401 – rejects unauthenticated request', async () => {
    const res = await request(app).post(`/api/rooms/${ROOM_ID}/join`);
    expect(res.status).toBe(401);
  });

  it('500 – handles database error', async () => {
    db.query.mockRejectedValueOnce(new Error('DB error'));

    const res = await request(app)
      .post(`/api/rooms/${ROOM_ID}/join`)
      .set('Authorization', `Bearer ${otherToken}`);

    expect(res.status).toBe(500);
  });
});

describe('GET /api/rooms/:id/participants', () => {
  beforeEach(() => jest.resetAllMocks());

  it('200 – returns participant list', async () => {
    db.query.mockResolvedValueOnce({
      rows: [{ id: OWNER_ID, username: 'owner', email: 'owner@test.com', joined_at: new Date() }],
    });

    const res = await request(app)
      .get(`/api/rooms/${ROOM_ID}/participants`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body[0].username).toBe('owner');
  });

  it('401 – rejects unauthenticated request', async () => {
    const res = await request(app).get(`/api/rooms/${ROOM_ID}/participants`);
    expect(res.status).toBe(401);
  });

  it('500 – handles database error', async () => {
    db.query.mockRejectedValueOnce(new Error('DB error'));

    const res = await request(app)
      .get(`/api/rooms/${ROOM_ID}/participants`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(res.status).toBe(500);
  });
});
