import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { queryOne, run } from '../db/database.js';
import { JWT_SECRET, verifyToken } from '../middleware/auth.js';

const router = Router();

// POST /api/auth/login
router.post('/login', (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const user = queryOne('SELECT * FROM users WHERE username = ?', [username]);
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const validPassword = bcrypt.compareSync(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { userId: user.id, role: user.role, fullName: user.full_name },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    // Update last login
    run('UPDATE users SET updated_at = CURRENT_TIMESTAMP WHERE id = ?', [user.id]);

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        fullName: user.full_name,
        entityType: user.entity_type,
        sector: user.sector,
        location: user.location,
        languagePref: user.language_pref,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/register — enterprise users only
router.post('/register', (req, res) => {
  try {
    const {
      username, password, fullName, entityType, sector, location,
      yearsActive, memberCount, contact, dataCadence, bankAccount,
    } = req.body;

    if (!username || !password || !fullName) {
      return res.status(400).json({ error: 'Username, password, and full name are required' });
    }

    const existing = queryOne('SELECT id FROM users WHERE username = ?', [username]);
    if (existing) {
      return res.status(409).json({ error: 'Username already exists' });
    }

    const passwordHash = bcrypt.hashSync(password, 10);

    const result = run(
      `INSERT INTO users (username, password_hash, role, full_name, entity_type, sector, location, years_active, member_count, contact, data_cadence, bank_account)
       VALUES (?, ?, 'enterprise_user', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [username, passwordHash, fullName, entityType || 'individual', sector || '', location || '', yearsActive || 0, memberCount || 1, contact || '', dataCadence || 'monthly', bankAccount || '']
    );

    const token = jwt.sign(
      { userId: result.lastInsertRowid, role: 'enterprise_user', fullName },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.status(201).json({
      token,
      user: {
        id: result.lastInsertRowid,
        username,
        role: 'enterprise_user',
        fullName,
        entityType: entityType || 'individual',
        sector: sector || '',
        location: location || '',
        languagePref: 'en',
      },
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/auth/me — get current user profile
router.get('/me', verifyToken, (req, res) => {
  try {
    const user = queryOne('SELECT * FROM users WHERE id = ?', [req.user.userId]);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Don't send password hash
    const { password_hash, ...userWithoutPassword } = user;
    res.json(userWithoutPassword);
  } catch (err) {
    console.error('Get profile error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /api/auth/me — update current user profile
router.put('/me', verifyToken, (req, res) => {
  try {
    const { fullName, contact, location, dataCadence, languagePref, bankAccount } = req.body;
    run(
      `UPDATE users SET 
        full_name = COALESCE(?, full_name),
        contact = COALESCE(?, contact),
        location = COALESCE(?, location),
        data_cadence = COALESCE(?, data_cadence),
        language_pref = COALESCE(?, language_pref),
        bank_account = COALESCE(?, bank_account),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?`,
      [fullName, contact, location, dataCadence, languagePref, bankAccount, req.user.userId]
    );
    const user = queryOne('SELECT * FROM users WHERE id = ?', [req.user.userId]);
    const { password_hash, ...userWithoutPassword } = user;
    res.json(userWithoutPassword);
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
