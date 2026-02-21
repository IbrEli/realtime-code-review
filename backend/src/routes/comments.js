const router = require('express').Router();
const { body, query: qv, validationResult } = require('express-validator');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

// GET /api/comments?roomId=<uuid>
router.get(
  '/',
  authenticate,
  [qv('roomId').isUUID()],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const result = await db.query(
        `SELECT c.*, u.username
         FROM comments c
         JOIN users u ON c.user_id = u.id
         WHERE c.room_id = $1
         ORDER BY c.line_number ASC, c.created_at ASC`,
        [req.query.roomId]
      );
      res.json(result.rows);
    } catch (err) {
      console.error('get comments error:', err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// POST /api/comments
router.post(
  '/',
  authenticate,
  [
    body('room_id').isUUID(),
    body('line_number').isInt({ min: 1 }),
    body('content').isLength({ min: 1, max: 2000 }).trim(),
    body('parent_id').optional({ nullable: true }).isUUID(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { room_id, line_number, content, parent_id = null } = req.body;

    try {
      const insertResult = await db.query(
        `INSERT INTO comments (room_id, user_id, line_number, content, parent_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [room_id, req.user.id, line_number, content, parent_id]
      );

      const fullComment = await db.query(
        `SELECT c.*, u.username
         FROM comments c
         JOIN users u ON c.user_id = u.id
         WHERE c.id = $1`,
        [insertResult.rows[0].id]
      );

      res.status(201).json(fullComment.rows[0]);
    } catch (err) {
      console.error('create comment error:', err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// PUT /api/comments/:id
router.put(
  '/:id',
  authenticate,
  [body('content').isLength({ min: 1, max: 2000 }).trim()],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const existing = await db.query('SELECT * FROM comments WHERE id = $1', [req.params.id]);
      if (existing.rows.length === 0) {
        return res.status(404).json({ error: 'Comment not found' });
      }
      if (existing.rows[0].user_id !== req.user.id) {
        return res.status(403).json({ error: 'Forbidden: you can only edit your own comments' });
      }

      const result = await db.query(
        'UPDATE comments SET content = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
        [req.body.content, req.params.id]
      );
      res.json(result.rows[0]);
    } catch (err) {
      console.error('update comment error:', err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// DELETE /api/comments/:id
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const existing = await db.query('SELECT * FROM comments WHERE id = $1', [req.params.id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Comment not found' });
    }
    if (existing.rows[0].user_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden: you can only delete your own comments' });
    }

    await db.query('DELETE FROM comments WHERE id = $1', [req.params.id]);
    res.json({ message: 'Comment deleted successfully' });
  } catch (err) {
    console.error('delete comment error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PATCH /api/comments/:id/resolve
router.patch('/:id/resolve', authenticate, async (req, res) => {
  try {
    const existing = await db.query('SELECT * FROM comments WHERE id = $1', [req.params.id]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    const result = await db.query(
      'UPDATE comments SET resolved = NOT resolved, updated_at = NOW() WHERE id = $1 RETURNING *',
      [req.params.id]
    );
    res.json(result.rows[0]);
  } catch (err) {
    console.error('resolve comment error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
