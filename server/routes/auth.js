const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const pool = require('../db/db');
const { register, login } = require('../controllers/authController');
const verifyToken = require('../middleware/authMiddleware');

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret_key';

// Ensure role and google_id columns exist safely
pool
  .query(`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS role VARCHAR(50) DEFAULT 'Owner',
    ADD COLUMN IF NOT EXISTS google_id VARCHAR(255)
  `)
  .catch((err) => console.error('Error altering users table:', err));

// Route for User Registration
router.post('/register', register);

// Route for User Login
router.post('/login', login);

// Route for Continue with Google
router.post('/google', async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({ error: 'Google credential is required' });
    }

    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    const email = payload.email;
    const name = payload.name || email.split('@')[0];
    const googleId = payload.sub;

    let userResult = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    let user = userResult.rows[0];

    if (!user) {
      const insertResult = await pool.query(
        `INSERT INTO users (name, email, password, role, google_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [name, email, 'GOOGLE_OAUTH_USER', 'Owner', googleId]
      );
      user = insertResult.rows[0];
    } else if (!user.google_id) {
      await pool.query('UPDATE users SET google_id = $1 WHERE id = $2', [googleId, user.id]);
    }

    const role = user.role || 'Owner';
    const token = jwt.sign(
      {
        id: user.id,
        userId: user.id,
        name: user.name,
        email: user.email,
        role,
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      role,
      userData: {
        id: user.id,
        name: user.name,
        email: user.email,
        role,
      },
    });
  } catch (error) {
    console.error('Google login error:', error);
    res.status(401).json({ error: 'Google authentication failed' });
  }
});

// Protected Route Example (Only accessible with a valid token)
router.get('/profile', verifyToken, async (req, res) => {
  try {
    // req.user contains the decoded token data (id and role)
    res.json({
      message: 'Welcome to your secure profile!',
      userData: req.user,
    });
  } catch (err) {
    res.status(500).json({ error: 'Server Error' });
  }
});

module.exports = router;
