import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { getDb } from './db/database.js';
import authRoutes from './routes/auth.js';
import transactionRoutes from './routes/transactions.js';
import customerRoutes from './routes/customers.js';
import loanRoutes from './routes/loans.js';
import chatRoutes from './routes/chat.js';
import { verifyToken } from './middleware/auth.js';
import { recalculateScore, getLatestScore, getCashFlowAnalytics } from './scoring/engine.js';
import { queryAll } from './db/database.js';

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize database
getDb();
console.log('Database initialized');

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/loans', loanRoutes);
app.use('/api/chat', chatRoutes);

// Score & analytics endpoints (shared between portals)
function handleScore(req, res) {
  try {
    const userId = req.params.userId || req.user.userId;
    if (req.user.role === 'enterprise_user' && parseInt(userId) !== req.user.userId) {
      return res.status(403).json({ error: 'Access denied' });
    }
    const score = getLatestScore(parseInt(userId));
    if (!score) {
      const calculated = recalculateScore(parseInt(userId));
      return res.json(calculated || { totalScore: 0, riskFlag: 'high', breakdown: null });
    }
    res.json(score);
  } catch (err) {
    console.error('Get score error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}
app.get('/api/score', verifyToken, handleScore);
app.get('/api/score/:userId', verifyToken, handleScore);

function handleAnalytics(req, res) {
  try {
    const userId = req.params.userId || req.user.userId;
    if (req.user.role === 'enterprise_user' && parseInt(userId) !== req.user.userId) {
      return res.status(403).json({ error: 'Access denied' });
    }
    const analytics = getCashFlowAnalytics(parseInt(userId));
    res.json(analytics);
  } catch (err) {
    console.error('Get analytics error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}
app.get('/api/analytics', verifyToken, handleAnalytics);
app.get('/api/analytics/:userId', verifyToken, handleAnalytics);

// Alerts endpoint
app.get('/api/alerts', verifyToken, (req, res) => {
  try {
    const userId = req.user.role === 'enterprise_user' ? req.user.userId : null;
    let alerts;
    if (userId) {
      alerts = queryAll('SELECT * FROM alerts WHERE user_id = ? ORDER BY created_at DESC LIMIT 20', [userId]);
    } else {
      alerts = queryAll(
        `SELECT a.*, u.full_name FROM alerts a JOIN users u ON a.user_id = u.id ORDER BY a.created_at DESC LIMIT 30`
      );
    }
    res.json({ alerts });
  } catch (err) {
    console.error('Get alerts error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`NABARD Server running on http://localhost:${PORT}`);
});

export default app;
