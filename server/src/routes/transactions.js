import { Router } from 'express';
import { queryAll, queryOne, run } from '../db/database.js';
import { verifyToken } from '../middleware/auth.js';
import { recalculateScore } from '../scoring/engine.js';

const router = Router();

// POST /api/transactions — add income or expense entry
router.post('/', verifyToken, (req, res) => {
  try {
    const { type, amount, category, sourceDescription, note, periodDate } = req.body;
    
    if (!type || !amount || !periodDate) {
      return res.status(400).json({ error: 'Type, amount, and period date are required' });
    }
    if (!['income', 'expense'].includes(type)) {
      return res.status(400).json({ error: 'Type must be "income" or "expense"' });
    }

    const userId = req.user.userId;

    run(
      `INSERT INTO transactions (user_id, type, amount, category, source_description, note, period_date)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userId, type, parseFloat(amount), category || null, sourceDescription || null, note || null, periodDate]
    );

    // Recalculate score immediately
    const score = recalculateScore(userId);

    res.status(201).json({
      message: 'Transaction recorded successfully',
      score,
    });
  } catch (err) {
    console.error('Transaction error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/transactions — get user's transactions
router.get('/', verifyToken, (req, res) => {
  try {
    const userId = req.user.userId;
    const { limit = 50, offset = 0, type } = req.query;

    let sql = 'SELECT * FROM transactions WHERE user_id = ?';
    const params = [userId];

    if (type) {
      sql += ' AND type = ?';
      params.push(type);
    }

    sql += ' ORDER BY period_date DESC, created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    const transactions = queryAll(sql, params);
    const total = queryOne(
      'SELECT COUNT(*) as count FROM transactions WHERE user_id = ?',
      [userId]
    );

    res.json({ transactions, total: total.count });
  } catch (err) {
    console.error('Get transactions error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/transactions/summary — aggregated summary for dashboard
router.get('/summary', verifyToken, (req, res) => {
  try {
    const userId = req.user.userId;

    const summary = queryAll(
      `SELECT 
        period_date,
        SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as total_income,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as total_expense
       FROM transactions 
       WHERE user_id = ?
       GROUP BY period_date
       ORDER BY period_date ASC`,
      [userId]
    );

    const totalIncome = summary.reduce((s, p) => s + p.total_income, 0);
    const totalExpense = summary.reduce((s, p) => s + p.total_expense, 0);

    res.json({
      periods: summary.map(p => ({
        period: p.period_date,
        income: p.total_income,
        expense: p.total_expense,
        netFlow: p.total_income - p.total_expense,
      })),
      totals: {
        income: totalIncome,
        expense: totalExpense,
        netFlow: totalIncome - totalExpense,
        profitLoss: totalIncome - totalExpense,
      },
    });
  } catch (err) {
    console.error('Summary error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
