const router = require('express').Router();
const { body, validationResult } = require('express-validator');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

const SUPPORTED_LANGUAGES = [
  'javascript', 'typescript', 'python', 'java', 'go',
  'rust', 'cpp', 'c', 'ruby', 'php', 'swift', 'kotlin', 'css', 'html', 'sql',
];

// GET /api/rooms
router.get('/', authenticate, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT r.id, r.name, r.description, r.language, r.owner_id,
              r.github_pr_url, r.created_at, r.updated_at,
              u.username AS owner_username,
              COUNT(DISTINCT rp.user_id)::int AS participant_count
       FROM rooms r
       JOIN users u ON r.owner_id = u.id
       LEFT JOIN room_participants rp ON r.id = rp.room_id
       WHERE r.is_active = true
       GROUP BY r.id, u.username
       ORDER BY r.created_at DESC`
    );
    res.json(result.rows);
  } catch (err) {
    console.error('list rooms error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/rooms
router.post(
  '/',
  authenticate,
  [
    body('name').isLength({ min: 1, max: 100 }).trim(),
    body('description').optional().isLength({ max: 500 }),
    body('language').optional().isIn(SUPPORTED_LANGUAGES),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, description = null, language = 'javascript' } = req.body;

    try {
      const result = await db.query(
        `INSERT INTO rooms (name, description, owner_id, language)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [name, description, req.user.id, language]
      );

      await db.query(
        'INSERT INTO room_participants (room_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [result.rows[0].id, req.user.id]
      );

      res.status(201).json(result.rows[0]);
    } catch (err) {
      console.error('create room error:', err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// GET /api/rooms/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT r.*, u.username AS owner_username
       FROM rooms r
       JOIN users u ON r.owner_id = u.id
       WHERE r.id = $1 AND r.is_active = true`,
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Room not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('get room error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// PUT /api/rooms/:id
router.put(
  '/:id',
  authenticate,
  [
    body('name').optional().isLength({ min: 1, max: 100 }).trim(),
    body('description').optional().isLength({ max: 500 }),
    body('language').optional().isIn(SUPPORTED_LANGUAGES),
    body('code_content').optional().isString(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    try {
      const roomResult = await db.query('SELECT * FROM rooms WHERE id = $1 AND is_active = true', [req.params.id]);
      if (roomResult.rows.length === 0) {
        return res.status(404).json({ error: 'Room not found' });
      }
      if (roomResult.rows[0].owner_id !== req.user.id) {
        return res.status(403).json({ error: 'Forbidden: only the owner can update this room' });
      }

      const { name, description, language, code_content } = req.body;
      const updates = [];
      const values = [];
      let i = 1;

      if (name !== undefined) { updates.push(`name = $${i++}`); values.push(name); }
      if (description !== undefined) { updates.push(`description = $${i++}`); values.push(description); }
      if (language !== undefined) { updates.push(`language = $${i++}`); values.push(language); }
      if (code_content !== undefined) { updates.push(`code_content = $${i++}`); values.push(code_content); }

      if (updates.length === 0) {
        return res.json(roomResult.rows[0]);
      }

      updates.push(`updated_at = NOW()`);
      values.push(req.params.id);

      const updated = await db.query(
        `UPDATE rooms SET ${updates.join(', ')} WHERE id = $${i} RETURNING *`,
        values
      );
      res.json(updated.rows[0]);
    } catch (err) {
      console.error('update room error:', err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

// DELETE /api/rooms/:id
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const roomResult = await db.query('SELECT * FROM rooms WHERE id = $1', [req.params.id]);
    if (roomResult.rows.length === 0) {
      return res.status(404).json({ error: 'Room not found' });
    }
    if (roomResult.rows[0].owner_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden: only the owner can delete this room' });
    }

    await db.query('UPDATE rooms SET is_active = false WHERE id = $1', [req.params.id]);
    res.json({ message: 'Room deleted successfully' });
  } catch (err) {
    console.error('delete room error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/rooms/:id/join
router.post('/:id/join', authenticate, async (req, res) => {
  try {
    const roomResult = await db.query(
      'SELECT * FROM rooms WHERE id = $1 AND is_active = true',
      [req.params.id]
    );
    if (roomResult.rows.length === 0) {
      return res.status(404).json({ error: 'Room not found' });
    }

    await db.query(
      'INSERT INTO room_participants (room_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [req.params.id, req.user.id]
    );

    res.json({ message: 'Joined room successfully', room: roomResult.rows[0] });
  } catch (err) {
    console.error('join room error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/rooms/:id/participants
router.get('/:id/participants', authenticate, async (req, res) => {
  try {
    const result = await db.query(
      `SELECT u.id, u.username, u.email, rp.joined_at
       FROM room_participants rp
       JOIN users u ON rp.user_id = u.id
       WHERE rp.room_id = $1
       ORDER BY rp.joined_at ASC`,
      [req.params.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('get participants error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
