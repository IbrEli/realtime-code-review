const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');

jest.mock('../src/db', () => ({ query: jest.fn() }));
jest.mock('axios');

const db = require('../src/db');
const axios = require('axios');

const USER_ID = 'd9428888-122b-4fe9-8ca4-1e5aeb3e1d3c';
const ROOM_ID = 'e3d70147-6b2a-4c1c-af27-3d50c29e8b5a';

const makeToken = () =>
  jwt.sign({ id: USER_ID, username: 'testuser', email: 'test@test.com' }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });

const token = makeToken();

const mockPrResponse = {
  data: {
    title: 'Fix critical bug',
    body: 'This fixes a critical bug',
    state: 'open',
    user: { login: 'devuser' },
    base: { ref: 'main' },
    head: { ref: 'fix/critical-bug' },
    html_url: 'https://github.com/owner/repo/pull/42',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-02T00:00:00Z',
  },
};

const mockFilesResponse = {
  data: [
    {
      filename: 'src/app.js',
      status: 'modified',
      additions: 10,
      deletions: 3,
      patch: '@@ -1,3 +1,10 @@\n+const x = 1;',
    },
    {
      filename: 'src/new-file.js',
      status: 'added',
      additions: 5,
      deletions: 0,
      patch: null,
    },
  ],
};

describe('POST /api/github/pr', () => {
  beforeEach(() => jest.resetAllMocks());

  it('200 – fetches and persists PR data', async () => {
    axios.get
      .mockResolvedValueOnce(mockPrResponse)
      .mockResolvedValueOnce(mockFilesResponse);
    db.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .post('/api/github/pr')
      .set('Authorization', `Bearer ${token}`)
      .send({ pr_url: 'https://github.com/owner/repo/pull/42', room_id: ROOM_ID });

    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Fix critical bug');
    expect(res.body.author).toBe('devuser');
    expect(Array.isArray(res.body.files)).toBe(true);
    expect(res.body.files).toHaveLength(2);
  });

  it('400 – rejects invalid URL', async () => {
    const res = await request(app)
      .post('/api/github/pr')
      .set('Authorization', `Bearer ${token}`)
      .send({ pr_url: 'not-a-url', room_id: ROOM_ID });

    expect(res.status).toBe(400);
  });

  it('400 – rejects non-GitHub URL', async () => {
    const res = await request(app)
      .post('/api/github/pr')
      .set('Authorization', `Bearer ${token}`)
      .send({ pr_url: 'https://gitlab.com/owner/repo/pull/1', room_id: ROOM_ID });

    expect(res.status).toBe(400);
  });

  it('400 – rejects invalid room_id (non-UUID)', async () => {
    const res = await request(app)
      .post('/api/github/pr')
      .set('Authorization', `Bearer ${token}`)
      .send({ pr_url: 'https://github.com/owner/repo/pull/1', room_id: 'not-uuid' });

    expect(res.status).toBe(400);
  });

  it('400 – rejects malformed PR URL (missing pull number)', async () => {
    const res = await request(app)
      .post('/api/github/pr')
      .set('Authorization', `Bearer ${token}`)
      .send({ pr_url: 'https://github.com/owner/repo/issues/1', room_id: ROOM_ID });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/invalid/i);
  });

  it('404 – handles GitHub 404 response', async () => {
    const err = new Error('Not Found');
    err.response = { status: 404 };
    axios.get.mockRejectedValueOnce(err);

    const res = await request(app)
      .post('/api/github/pr')
      .set('Authorization', `Bearer ${token}`)
      .send({ pr_url: 'https://github.com/owner/repo/pull/9999', room_id: ROOM_ID });

    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/not found/i);
  });

  it('403 – handles GitHub 403 rate limit', async () => {
    const err = new Error('Forbidden');
    err.response = { status: 403 };
    axios.get.mockRejectedValueOnce(err);

    const res = await request(app)
      .post('/api/github/pr')
      .set('Authorization', `Bearer ${token}`)
      .send({ pr_url: 'https://github.com/owner/repo/pull/1', room_id: ROOM_ID });

    expect(res.status).toBe(403);
  });

  it('403 – handles GitHub 401 unauthorized', async () => {
    const err = new Error('Unauthorized');
    err.response = { status: 401 };
    axios.get.mockRejectedValueOnce(err);

    const res = await request(app)
      .post('/api/github/pr')
      .set('Authorization', `Bearer ${token}`)
      .send({ pr_url: 'https://github.com/owner/repo/pull/1', room_id: ROOM_ID });

    expect(res.status).toBe(403);
  });

  it('500 – handles network error', async () => {
    axios.get.mockRejectedValueOnce(new Error('Network error'));

    const res = await request(app)
      .post('/api/github/pr')
      .set('Authorization', `Bearer ${token}`)
      .send({ pr_url: 'https://github.com/owner/repo/pull/1', room_id: ROOM_ID });

    expect(res.status).toBe(500);
  });

  it('401 – rejects unauthenticated request', async () => {
    const res = await request(app)
      .post('/api/github/pr')
      .send({ pr_url: 'https://github.com/owner/repo/pull/1', room_id: ROOM_ID });

    expect(res.status).toBe(401);
  });
});

describe('GET /api/github/pr/:roomId', () => {
  beforeEach(() => jest.resetAllMocks());

  it('200 – returns PR data for a room', async () => {
    const prData = { title: 'Fix bug', files: [] };
    db.query.mockResolvedValueOnce({
      rows: [{ github_pr_url: 'https://github.com/o/r/pull/1', github_pr_data: prData }],
    });

    const res = await request(app)
      .get(`/api/github/pr/${ROOM_ID}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.pr_data.title).toBe('Fix bug');
    expect(res.body.pr_url).toBeDefined();
  });

  it('404 – returns 404 if room not found', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .get(`/api/github/pr/nonexistent-id`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/room not found/i);
  });

  it('404 – returns 404 if room has no PR', async () => {
    db.query.mockResolvedValueOnce({
      rows: [{ github_pr_url: null, github_pr_data: null }],
    });

    const res = await request(app)
      .get(`/api/github/pr/${ROOM_ID}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/no pull request/i);
  });

  it('401 – rejects unauthenticated request', async () => {
    const res = await request(app).get(`/api/github/pr/${ROOM_ID}`);
    expect(res.status).toBe(401);
  });

  it('500 – handles database error', async () => {
    db.query.mockRejectedValueOnce(new Error('DB error'));

    const res = await request(app)
      .get(`/api/github/pr/${ROOM_ID}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(500);
  });
});
