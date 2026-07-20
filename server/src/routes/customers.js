import { Router } from 'express';
import { queryAll, queryOne, run } from '../db/database.js';
import { verifyToken, requireRole } from '../middleware/auth.js';
import { getLatestScore, getCashFlowAnalytics, recalculateScore } from '../scoring/engine.js';

const router = Router();

// GET /api/customers — list all enterprise users (bank employees only)
router.get('/', verifyToken, requireRole('bank_employee'), (req, res) => {
  try {
    const { riskFlag, entityType, loanStatus, sector, sortBy = 'full_name', limit = 100, offset = 0 } = req.query;

    let sql = `SELECT u.*, 
      (SELECT s.total_score FROM scores s WHERE s.user_id = u.id ORDER BY s.calculated_at DESC LIMIT 1) as latest_score,
      (SELECT s.risk_flag FROM scores s WHERE s.user_id = u.id ORDER BY s.calculated_at DESC LIMIT 1) as latest_risk_flag,
      (SELECT COUNT(*) FROM loan_requests lr WHERE lr.user_id = u.id AND lr.status = 'pending') as pending_requests,
      (SELECT COUNT(*) FROM loan_history lh WHERE lh.user_id = u.id AND lh.repayment_status NOT IN ('closed', 'pending')) as active_loans
      FROM users u WHERE u.role = 'enterprise_user'`;
    
    const params = [];

    if (entityType) {
      sql += ' AND u.entity_type = ?';
      params.push(entityType);
    }
    if (sector) {
      sql += ' AND u.sector = ?';
      params.push(sector);
    }

    sql += ' ORDER BY u.full_name ASC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    let customers = queryAll(sql, params);

    // Post-query filters (require subquery results)
    if (riskFlag) {
      customers = customers.filter(c => c.latest_risk_flag === riskFlag);
    }
    if (loanStatus === 'has_active') {
      customers = customers.filter(c => c.active_loans > 0);
    } else if (loanStatus === 'no_loan') {
      customers = customers.filter(c => c.active_loans === 0 && c.pending_requests === 0);
    } else if (loanStatus === 'applied') {
      customers = customers.filter(c => c.pending_requests > 0);
    }

    if (sortBy === 'score') {
      customers.sort((a, b) => (b.latest_score || 0) - (a.latest_score || 0));
    }

    // Remove password hash
    customers = customers.map(({ password_hash, ...rest }) => rest);

    const total = queryOne('SELECT COUNT(*) as count FROM users WHERE role = ?', ['enterprise_user']);

    res.json({ customers, total: total.count });
  } catch (err) {
    console.error('Get customers error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/customers/:id — full customer profile
router.get('/:id', verifyToken, requireRole('bank_employee'), (req, res) => {
  try {
    const customer = queryOne('SELECT * FROM users WHERE id = ? AND role = ?', [req.params.id, 'enterprise_user']);
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }

    const { password_hash, ...customerData } = customer;

    // Get latest score + breakdown
    const score = getLatestScore(customer.id);

    // Get cash flow analytics
    const analytics = getCashFlowAnalytics(customer.id);

    // Get loan history
    const loanHistory = queryAll(
      'SELECT * FROM loan_history WHERE user_id = ? ORDER BY created_at DESC',
      [customer.id]
    );

    // Get pending loan request
    const pendingRequest = queryOne(
      'SELECT * FROM loan_requests WHERE user_id = ? AND status = ? ORDER BY created_at DESC LIMIT 1',
      [customer.id, 'pending']
    );

    // Get alerts
    const alerts = queryAll(
      'SELECT * FROM alerts WHERE user_id = ? ORDER BY created_at DESC LIMIT 10',
      [customer.id]
    );

    res.json({
      customer: customerData,
      score,
      analytics,
      loanHistory: loanHistory.map(lh => ({
        ...lh,
        formalities: lh.formalities_json ? JSON.parse(lh.formalities_json) : null,
        kfs: lh.kfs_json ? JSON.parse(lh.kfs_json) : null,
      })),
      pendingRequest,
      alerts,
    });
  } catch (err) {
    console.error('Get customer profile error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/customers/dashboard/stats — dashboard summary tiles
router.get('/dashboard/stats', verifyToken, requireRole('bank_employee'), (req, res) => {
  try {
    const totalCustomers = queryOne('SELECT COUNT(*) as count FROM users WHERE role = ?', ['enterprise_user']);
    
    const activeLoans = queryOne(
      `SELECT COUNT(*) as count FROM loan_history WHERE repayment_status IN ('on_time', 'delayed')`
    );

    const pendingRequests = queryOne(
      `SELECT COUNT(*) as count FROM loan_requests WHERE status = 'pending'`
    );

    const totalDisbursed = queryOne(
      `SELECT COALESCE(SUM(amount_sanctioned), 0) as total FROM loan_history WHERE disbursal_date IS NOT NULL`
    );

    // Risk breakdown
    const riskBreakdown = queryAll(
      `SELECT s.risk_flag, COUNT(DISTINCT s.user_id) as count 
       FROM scores s 
       INNER JOIN (
         SELECT user_id, MAX(calculated_at) as max_calc FROM scores GROUP BY user_id
       ) latest ON s.user_id = latest.user_id AND s.calculated_at = latest.max_calc
       GROUP BY s.risk_flag`
    );

    // NPA count
    const npaCount = queryOne(
      `SELECT COUNT(*) as count FROM loan_history WHERE repayment_status = 'defaulted'`
    );

    // Recent alerts (unread)
    const alerts = queryAll(
      `SELECT a.*, u.full_name FROM alerts a 
       JOIN users u ON a.user_id = u.id 
       WHERE a.is_read = 0 
       ORDER BY a.created_at DESC LIMIT 20`
    );

    // Pending loan requests with customer details
    const loanRequests = queryAll(
      `SELECT lr.*, u.full_name, u.entity_type, u.sector,
        (SELECT s.total_score FROM scores s WHERE s.user_id = lr.user_id ORDER BY s.calculated_at DESC LIMIT 1) as score,
        (SELECT s.risk_flag FROM scores s WHERE s.user_id = lr.user_id ORDER BY s.calculated_at DESC LIMIT 1) as risk_flag
       FROM loan_requests lr
       JOIN users u ON lr.user_id = u.id
       WHERE lr.status = 'pending'
       ORDER BY lr.created_at DESC`
    );

    res.json({
      totalCustomers: totalCustomers.count,
      activeLoans: activeLoans.count,
      pendingRequests: pendingRequests.count,
      totalDisbursed: totalDisbursed.total,
      npaCount: npaCount.count,
      riskBreakdown: {
        low: riskBreakdown.find(r => r.risk_flag === 'low')?.count || 0,
        medium: riskBreakdown.find(r => r.risk_flag === 'medium')?.count || 0,
        high: riskBreakdown.find(r => r.risk_flag === 'high')?.count || 0,
      },
      alerts,
      loanRequests,
    });
  } catch (err) {
    console.error('Dashboard stats error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
