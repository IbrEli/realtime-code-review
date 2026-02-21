const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');

jest.mock('../src/db', () => ({ query: jest.fn() }));
const db = require('../src/db');

const AUTHOR_ID = 'd9428888-122b-4fe9-8ca4-1e5aeb3e1d3c';
const OTHER_ID = '5f4dcc3b-5aa7-4ca9-92b6-7b1e5c8a9b0c';
const ROOM_ID = 'e3d70147-6b2a-4c1c-af27-3d50c29e8b5a';
const COMMENT_ID = 'b14c4ccd-ab2d-4e7e-b2b4-cbc5a9c50a4d';

const makeToken = (id = AUTHOR_ID, username = 'author') =>
  jwt.sign({ id, username, email: `${username}@test.com` }, process.env.JWT_SECRET, { expiresIn: '1h' });

const authorToken = makeToken(AUTHOR_ID, 'author');
const otherToken = makeToken(OTHER_ID, 'other');

const mockComment = {
  id: COMMENT_ID,
  room_id: ROOM_ID,
  user_id: AUTHOR_ID,
  line_number: 5,
  content: 'This looks wrong',
  parent_id: null,
  resolved: false,
  created_at: new Date(),
  updated_at: new Date(),
  username: 'author',
};

describe('GET /api/comments', () => {
  beforeEach(() => jest.resetAllMocks());

  it('200 – returns comments for a room', async () => {
    db.query.mockResolvedValueOnce({ rows: [mockComment] });

    const res = await request(app)
      .get(`/api/comments?roomId=${ROOM_ID}`)
      .set('Authorization', `Bearer ${authorToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body[0].content).toBe('This looks wrong');
  });

  it('400 – rejects missing roomId', async () => {
    const res = await request(app)
      .get('/api/comments')
      .set('Authorization', `Bearer ${authorToken}`);

    expect(res.status).toBe(400);
  });

  it('400 – rejects non-UUID roomId', async () => {
    const res = await request(app)
      .get('/api/comments?roomId=not-a-uuid')
      .set('Authorization', `Bearer ${authorToken}`);

    expect(res.status).toBe(400);
  });

  it('401 – rejects unauthenticated request', async () => {
    const res = await request(app).get(`/api/comments?roomId=${ROOM_ID}`);
    expect(res.status).toBe(401);
  });

  it('500 – handles database error', async () => {
    db.query.mockRejectedValueOnce(new Error('DB error'));

    const res = await request(app)
      .get(`/api/comments?roomId=${ROOM_ID}`)
      .set('Authorization', `Bearer ${authorToken}`);

    expect(res.status).toBe(500);
  });
});

describe('POST /api/comments', () => {
  beforeEach(() => jest.resetAllMocks());

  it('201 – creates a comment', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [mockComment] })      // INSERT
      .mockResolvedValueOnce({ rows: [mockComment] });     // SELECT with username

    const res = await request(app)
      .post('/api/comments')
      .set('Authorization', `Bearer ${authorToken}`)
      .send({ room_id: ROOM_ID, line_number: 5, content: 'This looks wrong' });

    expect(res.status).toBe(201);
    expect(res.body.content).toBe('This looks wrong');
  });

  it('201 – creates a reply comment with parent_id', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [{ ...mockComment, parent_id: COMMENT_ID }] })
      .mockResolvedValueOnce({ rows: [{ ...mockComment, parent_id: COMMENT_ID }] });

    const res = await request(app)
      .post('/api/comments')
      .set('Authorization', `Bearer ${authorToken}`)
      .send({ room_id: ROOM_ID, line_number: 5, content: 'Reply', parent_id: COMMENT_ID });

    expect(res.status).toBe(201);
  });

  it('400 – rejects invalid room_id (not UUID)', async () => {
    const res = await request(app)
      .post('/api/comments')
      .set('Authorization', `Bearer ${authorToken}`)
      .send({ room_id: 'not-uuid', line_number: 5, content: 'Comment' });

    expect(res.status).toBe(400);
  });

  it('400 – rejects line_number < 1', async () => {
    const res = await request(app)
      .post('/api/comments')
      .set('Authorization', `Bearer ${authorToken}`)
      .send({ room_id: ROOM_ID, line_number: 0, content: 'Comment' });

    expect(res.status).toBe(400);
  });

  it('400 – rejects empty content', async () => {
    const res = await request(app)
      .post('/api/comments')
      .set('Authorization', `Bearer ${authorToken}`)
      .send({ room_id: ROOM_ID, line_number: 1, content: '' });

    expect(res.status).toBe(400);
  });

  it('401 – rejects unauthenticated request', async () => {
    const res = await request(app)
      .post('/api/comments')
      .send({ room_id: ROOM_ID, line_number: 1, content: 'Comment' });

    expect(res.status).toBe(401);
  });

  it('500 – handles database error', async () => {
    db.query.mockRejectedValueOnce(new Error('DB error'));

    const res = await request(app)
      .post('/api/comments')
      .set('Authorization', `Bearer ${authorToken}`)
      .send({ room_id: ROOM_ID, line_number: 1, content: 'Comment' });

    expect(res.status).toBe(500);
  });
});

describe('PUT /api/comments/:id', () => {
  beforeEach(() => jest.resetAllMocks());

  it('200 – author can update comment', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [mockComment] })
      .mockResolvedValueOnce({ rows: [{ ...mockComment, content: 'Updated content' }] });

    const res = await request(app)
      .put(`/api/comments/${COMMENT_ID}`)
      .set('Authorization', `Bearer ${authorToken}`)
      .send({ content: 'Updated content' });

    expect(res.status).toBe(200);
    expect(res.body.content).toBe('Updated content');
  });

  it('403 – non-author cannot update comment', async () => {
    db.query.mockResolvedValueOnce({ rows: [mockComment] });

    const res = await request(app)
      .put(`/api/comments/${COMMENT_ID}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ content: 'Hacked content' });

    expect(res.status).toBe(403);
  });

  it('404 – returns 404 for unknown comment', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .put(`/api/comments/nonexistent-id`)
      .set('Authorization', `Bearer ${authorToken}`)
      .send({ content: 'Updated' });

    expect(res.status).toBe(404);
  });

  it('400 – rejects empty content', async () => {
    const res = await request(app)
      .put(`/api/comments/${COMMENT_ID}`)
      .set('Authorization', `Bearer ${authorToken}`)
      .send({ content: '' });

    expect(res.status).toBe(400);
  });

  it('401 – rejects unauthenticated request', async () => {
    const res = await request(app)
      .put(`/api/comments/${COMMENT_ID}`)
      .send({ content: 'Updated' });

    expect(res.status).toBe(401);
  });

  it('500 – handles database error', async () => {
    db.query.mockRejectedValueOnce(new Error('DB error'));

    const res = await request(app)
      .put(`/api/comments/${COMMENT_ID}`)
      .set('Authorization', `Bearer ${authorToken}`)
      .send({ content: 'Updated' });

    expect(res.status).toBe(500);
  });
});

describe('DELETE /api/comments/:id', () => {
  beforeEach(() => jest.resetAllMocks());

  it('200 – author can delete comment', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [mockComment] })
      .mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .delete(`/api/comments/${COMMENT_ID}`)
      .set('Authorization', `Bearer ${authorToken}`);

    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/deleted/i);
  });

  it('403 – non-author cannot delete comment', async () => {
    db.query.mockResolvedValueOnce({ rows: [mockComment] });

    const res = await request(app)
      .delete(`/api/comments/${COMMENT_ID}`)
      .set('Authorization', `Bearer ${otherToken}`);

    expect(res.status).toBe(403);
  });

  it('404 – returns 404 for unknown comment', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .delete(`/api/comments/nonexistent`)
      .set('Authorization', `Bearer ${authorToken}`);

    expect(res.status).toBe(404);
  });

  it('401 – rejects unauthenticated request', async () => {
    const res = await request(app).delete(`/api/comments/${COMMENT_ID}`);
    expect(res.status).toBe(401);
  });

  it('500 – handles database error', async () => {
    db.query.mockRejectedValueOnce(new Error('DB error'));

    const res = await request(app)
      .delete(`/api/comments/${COMMENT_ID}`)
      .set('Authorization', `Bearer ${authorToken}`);

    expect(res.status).toBe(500);
  });
});

describe('PATCH /api/comments/:id/resolve', () => {
  beforeEach(() => jest.resetAllMocks());

  it('200 – toggles resolved status', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [mockComment] })
      .mockResolvedValueOnce({ rows: [{ ...mockComment, resolved: true }] });

    const res = await request(app)
      .patch(`/api/comments/${COMMENT_ID}/resolve`)
      .set('Authorization', `Bearer ${authorToken}`);

    expect(res.status).toBe(200);
    expect(res.body.resolved).toBe(true);
  });

  it('200 – any authenticated user can toggle resolve', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [mockComment] })
      .mockResolvedValueOnce({ rows: [{ ...mockComment, resolved: true }] });

    const res = await request(app)
      .patch(`/api/comments/${COMMENT_ID}/resolve`)
      .set('Authorization', `Bearer ${otherToken}`);

    expect(res.status).toBe(200);
  });

  it('404 – returns 404 for unknown comment', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .patch(`/api/comments/nonexistent/resolve`)
      .set('Authorization', `Bearer ${authorToken}`);

    expect(res.status).toBe(404);
  });

  it('401 – rejects unauthenticated request', async () => {
    const res = await request(app).patch(`/api/comments/${COMMENT_ID}/resolve`);
    expect(res.status).toBe(401);
  });

  it('500 – handles database error', async () => {
    db.query.mockRejectedValueOnce(new Error('DB error'));

    const res = await request(app)
      .patch(`/api/comments/${COMMENT_ID}/resolve`)
      .set('Authorization', `Bearer ${authorToken}`);

    expect(res.status).toBe(500);
  });
});
