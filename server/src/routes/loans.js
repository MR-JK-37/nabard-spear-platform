import { Router } from 'express';
import { queryAll, queryOne, run } from '../db/database.js';
import { verifyToken, requireRole } from '../middleware/auth.js';
import { recalculateScore, getLatestScore } from '../scoring/engine.js';
import { INTEREST_RATES } from '../scoring/config.js';

const router = Router();

// POST /api/loans/apply — enterprise user submits loan request
router.post('/apply', verifyToken, requireRole('enterprise_user'), (req, res) => {
  try {
    const { amount, purpose, tenureMonths, guarantorName, guarantorContact, collateralNotes, consentGiven } = req.body;

    if (!amount || !purpose || !tenureMonths) {
      return res.status(400).json({ error: 'Amount, purpose, and tenure are required' });
    }

    const userId = req.user.userId;

    // Check for existing pending request
    const existing = queryOne(
      'SELECT id FROM loan_requests WHERE user_id = ? AND status = ?',
      [userId, 'pending']
    );
    if (existing) {
      return res.status(409).json({ error: 'You already have a pending loan request. Please wait for a decision on your current request.' });
    }

    // Get current score/risk
    const score = getLatestScore(userId);

    const result = run(
      `INSERT INTO loan_requests (user_id, amount, purpose, tenure_months, risk_flag_at_apply, score_at_apply, guarantor_name, guarantor_contact, collateral_notes, consent_given)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, parseFloat(amount), purpose, parseInt(tenureMonths),
       score?.riskFlag || 'high', score?.totalScore || 0,
       guarantorName || null, guarantorContact || null, collateralNotes || null,
       consentGiven ? 1 : 0]
    );

    res.status(201).json({
      message: 'Loan application submitted successfully',
      requestId: Number(result.lastInsertRowid),
    });
  } catch (err) {
    console.error('Loan apply error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/loans/requests — bank employee gets pending loan requests
router.get('/requests', verifyToken, requireRole('bank_employee'), (req, res) => {
  try {
    const requests = queryAll(
      `SELECT lr.*, u.full_name, u.entity_type, u.sector, u.location,
        (SELECT s.total_score FROM scores s WHERE s.user_id = lr.user_id ORDER BY s.calculated_at DESC LIMIT 1) as current_score,
        (SELECT s.risk_flag FROM scores s WHERE s.user_id = lr.user_id ORDER BY s.calculated_at DESC LIMIT 1) as current_risk_flag
       FROM loan_requests lr
       JOIN users u ON lr.user_id = u.id
       WHERE lr.status = 'pending'
       ORDER BY lr.created_at DESC`
    );

    res.json({ requests });
  } catch (err) {
    console.error('Get loan requests error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/loans/:id/decide — bank employee makes decision
router.post('/:id/decide', verifyToken, requireRole('bank_employee'), (req, res) => {
  try {
    const { decisionType, amountSanctioned, tenureMonths, interestRate, notes, formalities, referralType } = req.body;

    if (!decisionType || !['approved', 'conditional', 'rejected', 'referred'].includes(decisionType)) {
      return res.status(400).json({ error: 'Valid decision type is required' });
    }

    const loanRequest = queryOne('SELECT * FROM loan_requests WHERE id = ?', [req.params.id]);
    if (!loanRequest) {
      return res.status(404).json({ error: 'Loan request not found' });
    }
    if (loanRequest.status !== 'pending') {
      return res.status(400).json({ error: 'This request has already been decided' });
    }

    // Update request status
    const statusMap = { approved: 'approved', conditional: 'conditional', rejected: 'rejected', referred: 'referred' };
    run('UPDATE loan_requests SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [statusMap[decisionType], req.params.id]);

    // Generate KFS for approvals
    let kfs = null;
    if (decisionType === 'approved' || decisionType === 'conditional') {
      const sanctioned = amountSanctioned || loanRequest.amount;
      const tenure = tenureMonths || loanRequest.tenure_months;
      const rate = interestRate || INTEREST_RATES[loanRequest.risk_flag_at_apply] || 12;
      const monthlyRate = rate / 1200;
      const emi = sanctioned * monthlyRate * Math.pow(1 + monthlyRate, tenure) / (Math.pow(1 + monthlyRate, tenure) - 1);
      
      kfs = {
        amountSanctioned: sanctioned,
        tenureMonths: tenure,
        interestRatePA: rate,
        emi: Math.round(emi),
        totalRepayment: Math.round(emi * tenure),
        totalInterest: Math.round(emi * tenure - sanctioned),
        coolingOffPeriod: '3 days from sanction date',
        grievanceOfficer: 'Branch Manager',
      };
    }

    // Create loan history entry (audit trail)
    run(
      `INSERT INTO loan_history (user_id, loan_request_id, amount_sanctioned, tenure_months, interest_rate, 
       disbursal_date, repayment_status, outstanding, decision_by, decision_by_name, decision_type, 
       decision_notes, formalities_json, kfs_json, referral_type)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        loanRequest.user_id,
        loanRequest.id,
        amountSanctioned || (decisionType === 'approved' ? loanRequest.amount : null),
        tenureMonths || loanRequest.tenure_months,
        interestRate || INTEREST_RATES[loanRequest.risk_flag_at_apply] || null,
        (decisionType === 'approved') ? new Date().toISOString().split('T')[0] : null,
        (decisionType === 'approved' || decisionType === 'conditional') ? 'on_time' : 'pending',
        amountSanctioned || (decisionType === 'approved' ? loanRequest.amount : 0),
        req.user.userId,
        req.user.fullName,
        decisionType,
        notes || null,
        formalities ? JSON.stringify(formalities) : null,
        kfs ? JSON.stringify(kfs) : null,
        referralType || null,
      ]
    );

    // Recalculate score (repayment history factor may change)
    recalculateScore(loanRequest.user_id);

    res.json({
      message: `Loan request ${decisionType} successfully`,
      kfs,
    });
  } catch (err) {
    console.error('Loan decision error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/loans/history — get loan history for current user or specified user
function handleLoanHistory(req, res) {
  try {
    let userId;
    if (req.params.userId && req.user.role === 'bank_employee') {
      userId = req.params.userId;
    } else {
      userId = req.user.userId;
    }

    const history = queryAll(
      'SELECT * FROM loan_history WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    );

    const formatted = history.map(h => ({
      ...h,
      formalities: h.formalities_json ? JSON.parse(h.formalities_json) : null,
      kfs: h.kfs_json ? JSON.parse(h.kfs_json) : null,
    }));

    // Also get any pending request
    const pendingRequest = queryOne(
      'SELECT * FROM loan_requests WHERE user_id = ? AND status = ? ORDER BY created_at DESC LIMIT 1',
      [userId, 'pending']
    );

    res.json({ history: formatted, pendingRequest });
  } catch (err) {
    console.error('Get loan history error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
}
router.get('/history', verifyToken, handleLoanHistory);
router.get('/history/:userId', verifyToken, handleLoanHistory);

// GET /api/loans/eligibility — check current user's loan eligibility
router.get('/eligibility', verifyToken, requireRole('enterprise_user'), (req, res) => {
  try {
    const score = getLatestScore(req.user.userId);
    const pendingRequest = queryOne(
      'SELECT * FROM loan_requests WHERE user_id = ? AND status = ?',
      [req.user.userId, 'pending']
    );

    res.json({
      score: score?.totalScore || 0,
      riskFlag: score?.riskFlag || 'high',
      breakdown: score?.breakdown || null,
      hasPendingRequest: !!pendingRequest,
      pendingRequest,
    });
  } catch (err) {
    console.error('Eligibility error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
