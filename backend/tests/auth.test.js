const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const app = require('../src/app');

jest.mock('../src/db', () => ({ query: jest.fn() }));
const db = require('../src/db');

const makeToken = (payload = {}) =>
  jwt.sign(
    { id: 'a1a1a1a1-a1a1-4a1a-a1a1-a1a1a1a1a1a1', username: 'testuser', email: 'test@example.com', ...payload },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );

describe('POST /api/auth/register', () => {
  beforeEach(() => jest.resetAllMocks());

  it('201 – registers a new user and returns token', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [] }) // no existing user
      .mockResolvedValueOnce({
        rows: [{ id: 'a1a1a1a1-a1a1-4a1a-a1a1-a1a1a1a1a1a1', username: 'testuser', email: 'test@example.com', created_at: new Date() }],
      });

    const res = await request(app).post('/api/auth/register').send({
      username: 'testuser',
      email: 'test@example.com',
      password: 'password123',
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.username).toBe('testuser');
  });

  it('400 – rejects short username', async () => {
    const res = await request(app).post('/api/auth/register').send({
      username: 'ab',
      email: 'test@example.com',
      password: 'password123',
    });
    expect(res.status).toBe(400);
    expect(res.body.errors).toBeDefined();
  });

  it('400 – rejects invalid email', async () => {
    const res = await request(app).post('/api/auth/register').send({
      username: 'testuser',
      email: 'not-an-email',
      password: 'password123',
    });
    expect(res.status).toBe(400);
  });

  it('400 – rejects short password', async () => {
    const res = await request(app).post('/api/auth/register').send({
      username: 'testuser',
      email: 'test@example.com',
      password: '123',
    });
    expect(res.status).toBe(400);
  });

  it('409 – rejects duplicate email or username', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ id: 'existing' }] });

    const res = await request(app).post('/api/auth/register').send({
      username: 'testuser',
      email: 'test@example.com',
      password: 'password123',
    });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already exists/i);
  });

  it('500 – handles database error on existence check', async () => {
    db.query.mockRejectedValueOnce(new Error('DB connection lost'));

    const res = await request(app).post('/api/auth/register').send({
      username: 'testuser',
      email: 'test@example.com',
      password: 'password123',
    });
    expect(res.status).toBe(500);
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(() => jest.resetAllMocks());

  it('200 – returns token on valid credentials', async () => {
    const hash = await bcrypt.hash('password123', 10);
    db.query.mockResolvedValueOnce({
      rows: [{ id: 'a1a1a1a1-a1a1-4a1a-a1a1-a1a1a1a1a1a1', username: 'testuser', email: 'test@example.com', password_hash: hash }],
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'test@example.com',
      password: 'password123',
    });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe('test@example.com');
  });

  it('401 – rejects wrong password', async () => {
    const hash = await bcrypt.hash('correctpass', 10);
    db.query.mockResolvedValueOnce({
      rows: [{ id: 'a1a1a1a1-a1a1-4a1a-a1a1-a1a1a1a1a1a1', username: 'testuser', email: 'test@example.com', password_hash: hash }],
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'test@example.com',
      password: 'wrongpass',
    });
    expect(res.status).toBe(401);
    expect(res.body.error).toMatch(/invalid credentials/i);
  });

  it('401 – rejects non-existent user', async () => {
    db.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'password123',
    });
    expect(res.status).toBe(401);
  });

  it('400 – rejects invalid email format', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'bad-email',
      password: 'password123',
    });
    expect(res.status).toBe(400);
  });

  it('400 – rejects missing password', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'test@example.com',
    });
    expect(res.status).toBe(400);
  });

  it('500 – handles database error', async () => {
    db.query.mockRejectedValueOnce(new Error('DB error'));

    const res = await request(app).post('/api/auth/login').send({
      email: 'test@example.com',
      password: 'password123',
    });
    expect(res.status).toBe(500);
  });
});

describe('GET /api/auth/me', () => {
  beforeEach(() => jest.resetAllMocks());

  it('200 – returns authenticated user', async () => {
    const token = makeToken();
    db.query.mockResolvedValueOnce({
      rows: [{ id: 'a1a1a1a1-a1a1-4a1a-a1a1-a1a1a1a1a1a1', username: 'testuser', email: 'test@example.com', created_at: new Date() }],
    });

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.username).toBe('testuser');
  });

  it('401 – rejects missing Authorization header', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('401 – rejects malformed Authorization header', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Token abc123');
    expect(res.status).toBe(401);
  });

  it('401 – rejects invalid token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(res.status).toBe(401);
  });

  it('404 – when user deleted after token issued', async () => {
    const token = makeToken();
    db.query.mockResolvedValueOnce({ rows: [] });

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
  });

  it('500 – handles database error', async () => {
    const token = makeToken();
    db.query.mockRejectedValueOnce(new Error('DB error'));

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(500);
  });
});

describe('GET /health', () => {
  it('200 – returns health status', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});

describe('404 handler', () => {
  it('404 – returns not found for unknown routes', async () => {
    const res = await request(app).get('/api/unknown-route');
    expect(res.status).toBe(404);
  });
});
