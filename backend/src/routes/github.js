const router = require('express').Router();
const { body, validationResult } = require('express-validator');
const axios = require('axios');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

const parsePrUrl = (url) => {
  const match = url.match(/github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)/);
  if (!match) return null;
  return { owner: match[1], repo: match[2], pullNumber: parseInt(match[3], 10) };
};

const buildGitHubHeaders = () => {
  const headers = {
    Accept: 'application/vnd.github.v3+json',
    'User-Agent': 'collab-review-platform',
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `token ${process.env.GITHUB_TOKEN}`;
  }
  return headers;
};

// POST /api/github/pr
router.post(
  '/pr',
  authenticate,
  [
    body('pr_url').isURL().contains('github.com'),
    body('room_id').isUUID(),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { pr_url, room_id } = req.body;
    const parsed = parsePrUrl(pr_url);
    if (!parsed) {
      return res.status(400).json({ error: 'Invalid GitHub PR URL format' });
    }

    const { owner, repo, pullNumber } = parsed;
    const headers = buildGitHubHeaders();

    try {
      const [prRes, filesRes] = await Promise.all([
        axios.get(
          `https://api.github.com/repos/${owner}/${repo}/pulls/${pullNumber}`,
          { headers }
        ),
        axios.get(
          `https://api.github.com/repos/${owner}/${repo}/pulls/${pullNumber}/files`,
          { headers }
        ),
      ]);

      const prData = {
        title: prRes.data.title,
        description: prRes.data.body,
        state: prRes.data.state,
        author: prRes.data.user.login,
        base_branch: prRes.data.base.ref,
        head_branch: prRes.data.head.ref,
        html_url: prRes.data.html_url,
        created_at: prRes.data.created_at,
        updated_at: prRes.data.updated_at,
        files: filesRes.data.map((f) => ({
          filename: f.filename,
          status: f.status,
          additions: f.additions,
          deletions: f.deletions,
          patch: f.patch || null,
        })),
      };

      await db.query(
        'UPDATE rooms SET github_pr_url = $1, github_pr_data = $2, updated_at = NOW() WHERE id = $3',
        [pr_url, JSON.stringify(prData), room_id]
      );

      res.json(prData);
    } catch (err) {
      if (err.response) {
        if (err.response.status === 404) {
          return res.status(404).json({ error: 'Pull request not found on GitHub' });
        }
        if (err.response.status === 403 || err.response.status === 401) {
          return res.status(403).json({ error: 'GitHub API rate limit exceeded or access denied' });
        }
      }
      console.error('github pr fetch error:', err.message);
      res.status(500).json({ error: 'Failed to fetch pull request data' });
    }
  }
);

// GET /api/github/pr/:roomId
router.get('/pr/:roomId', authenticate, async (req, res) => {
  try {
    const result = await db.query(
      'SELECT github_pr_url, github_pr_data FROM rooms WHERE id = $1 AND is_active = true',
      [req.params.roomId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Room not found' });
    }
    if (!result.rows[0].github_pr_data) {
      return res.status(404).json({ error: 'No pull request associated with this room' });
    }

    res.json({
      pr_url: result.rows[0].github_pr_url,
      pr_data: result.rows[0].github_pr_data,
    });
  } catch (err) {
    console.error('get github pr error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
