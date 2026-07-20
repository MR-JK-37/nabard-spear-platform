// SPEAR Score Engine — Core calculation module
// Sustainable Predictive Enterprise Assessment Rating

import { queryAll, queryOne, run } from '../db/database.js';
import { FACTOR_WEIGHTS, RISK_THRESHOLDS, ALERT_THRESHOLDS } from './config.js';
import {
  calcIncomeStability,
  calcExpenseDiscipline,
  calcCashFlowTrend,
  calcRepaymentHistory,
  calcBusinessTenure,
  calcSectorModifier,
  calcEntityModifier,
} from './factors.js';
import { projectCashFlow } from './projection.js';

/**
 * Recalculate SPEAR Score for a user
 * Called automatically on every transaction/loan event
 * Returns the complete score object with breakdown
 */
export function recalculateScore(userId) {
  const user = queryOne('SELECT * FROM users WHERE id = ?', [userId]);
  if (!user || user.role !== 'enterprise_user') return null;

  // Fetch transaction data grouped by period
  const transactions = queryAll(
    `SELECT type, amount, period_date FROM transactions 
     WHERE user_id = ? ORDER BY period_date ASC`,
    [userId]
  );

  // Aggregate income/expense by period
  const periodMap = new Map();
  for (const tx of transactions) {
    if (!periodMap.has(tx.period_date)) {
      periodMap.set(tx.period_date, { income: 0, expense: 0 });
    }
    const p = periodMap.get(tx.period_date);
    if (tx.type === 'income') p.income += tx.amount;
    else p.expense += tx.amount;
  }

  const periods = Array.from(periodMap.entries())
    .sort(([a], [b]) => a.localeCompare(b));
  
  const incomes = periods.map(([, p]) => p.income);
  const expenses = periods.map(([, p]) => p.expense);
  const netFlows = periods.map(([, p]) => p.income - p.expense);

  // Fetch loan history
  const loans = queryAll(
    `SELECT * FROM loan_history WHERE user_id = ? AND repayment_status IS NOT NULL`,
    [userId]
  );

  // Get previous score for alert comparison
  const prevScore = queryOne(
    `SELECT total_score FROM scores WHERE user_id = ? ORDER BY calculated_at DESC LIMIT 1`,
    [userId]
  );

  // Calculate each factor
  const incomeStability = calcIncomeStability(incomes);
  const expenseDiscipline = calcExpenseDiscipline(incomes, expenses);
  const cashFlowTrend = calcCashFlowTrend(netFlows);
  const repaymentHistory = calcRepaymentHistory(loans);
  const businessTenure = calcBusinessTenure(user.years_active);
  const sectorModifier = calcSectorModifier(user.sector);
  const entityModifier = calcEntityModifier(user.entity_type);

  // Weighted score calculation
  const totalScore = Math.round(
    incomeStability.score * FACTOR_WEIGHTS.incomeStability +
    expenseDiscipline.score * FACTOR_WEIGHTS.expenseDiscipline +
    cashFlowTrend.score * FACTOR_WEIGHTS.cashFlowTrend +
    repaymentHistory.score * FACTOR_WEIGHTS.repaymentHistory +
    businessTenure.score * FACTOR_WEIGHTS.businessTenure +
    sectorModifier.score * FACTOR_WEIGHTS.sectorModifier +
    entityModifier.score * FACTOR_WEIGHTS.entityModifier
  );

  // Determine risk flag
  let riskFlag;
  if (totalScore >= RISK_THRESHOLDS.low) riskFlag = 'low';
  else if (totalScore >= RISK_THRESHOLDS.medium) riskFlag = 'medium';
  else riskFlag = 'high';

  // Build breakdown object
  const breakdown = {
    factors: [
      { name: 'Income Stability', weight: FACTOR_WEIGHTS.incomeStability * 100, score: incomeStability.score, weighted: Math.round(incomeStability.score * FACTOR_WEIGHTS.incomeStability), explanation: incomeStability.explanation },
      { name: 'Expense Discipline', weight: FACTOR_WEIGHTS.expenseDiscipline * 100, score: expenseDiscipline.score, weighted: Math.round(expenseDiscipline.score * FACTOR_WEIGHTS.expenseDiscipline), explanation: expenseDiscipline.explanation },
      { name: 'Cash Flow Trend', weight: FACTOR_WEIGHTS.cashFlowTrend * 100, score: cashFlowTrend.score, weighted: Math.round(cashFlowTrend.score * FACTOR_WEIGHTS.cashFlowTrend), explanation: cashFlowTrend.explanation },
      { name: 'Repayment History', weight: FACTOR_WEIGHTS.repaymentHistory * 100, score: repaymentHistory.score, weighted: Math.round(repaymentHistory.score * FACTOR_WEIGHTS.repaymentHistory), explanation: repaymentHistory.explanation },
      { name: 'Business Tenure', weight: FACTOR_WEIGHTS.businessTenure * 100, score: businessTenure.score, weighted: Math.round(businessTenure.score * FACTOR_WEIGHTS.businessTenure), explanation: businessTenure.explanation },
      { name: 'Sector Risk', weight: FACTOR_WEIGHTS.sectorModifier * 100, score: sectorModifier.score, weighted: Math.round(sectorModifier.score * FACTOR_WEIGHTS.sectorModifier), explanation: sectorModifier.explanation },
      { name: 'Entity Type', weight: FACTOR_WEIGHTS.entityModifier * 100, score: entityModifier.score, weighted: Math.round(entityModifier.score * FACTOR_WEIGHTS.entityModifier), explanation: entityModifier.explanation },
    ],
    thresholds: {
      low: `≥ ${RISK_THRESHOLDS.low}`,
      medium: `${RISK_THRESHOLDS.medium}–${RISK_THRESHOLDS.low - 1}`,
      high: `< ${RISK_THRESHOLDS.medium}`,
    },
  };

  // Store score
  run(
    `INSERT INTO scores (user_id, total_score, risk_flag, income_stability, expense_discipline, cash_flow_trend, repayment_history, business_tenure, sector_modifier, entity_modifier, breakdown_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [userId, totalScore, riskFlag,
     incomeStability.score, expenseDiscipline.score, cashFlowTrend.score,
     repaymentHistory.score, businessTenure.score, sectorModifier.score,
     entityModifier.score, JSON.stringify(breakdown)]
  );

  // Generate alerts if needed
  generateAlerts(userId, totalScore, prevScore?.total_score, incomes, expenses, netFlows);

  // Calculate projection
  const projection = projectCashFlow(incomes, expenses, periods.map(([d]) => d));

  return {
    totalScore,
    riskFlag,
    breakdown,
    projection,
  };
}

/**
 * Get latest cached score for a user
 */
export function getLatestScore(userId) {
  const score = queryOne(
    `SELECT * FROM scores WHERE user_id = ? ORDER BY calculated_at DESC LIMIT 1`,
    [userId]
  );
  if (!score) return null;

  return {
    totalScore: score.total_score,
    riskFlag: score.risk_flag,
    breakdown: JSON.parse(score.breakdown_json || '{}'),
    calculatedAt: score.calculated_at,
  };
}

/**
 * Get cash flow analytics for a user (charts data)
 */
export function getCashFlowAnalytics(userId) {
  const transactions = queryAll(
    `SELECT type, amount, period_date FROM transactions 
     WHERE user_id = ? ORDER BY period_date ASC`,
    [userId]
  );

  const periodMap = new Map();
  for (const tx of transactions) {
    if (!periodMap.has(tx.period_date)) {
      periodMap.set(tx.period_date, { income: 0, expense: 0 });
    }
    const p = periodMap.get(tx.period_date);
    if (tx.type === 'income') p.income += tx.amount;
    else p.expense += tx.amount;
  }

  const periods = Array.from(periodMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, data]) => ({
      period: date,
      income: data.income,
      expense: data.expense,
      netFlow: data.income - data.expense,
    }));

  const incomes = periods.map(p => p.income);
  const expenses = periods.map(p => p.expense);
  const dates = periods.map(p => p.period);

  const projection = projectCashFlow(incomes, expenses, dates);

  return { periods, projection };
}

/**
 * Generate early warning alerts
 */
function generateAlerts(userId, currentScore, previousScore, incomes, expenses, netFlows) {
  // Score drop alert
  if (previousScore != null && previousScore - currentScore >= ALERT_THRESHOLDS.scoreDrop) {
    run(
      `INSERT INTO alerts (user_id, alert_type, message, severity, data_json) VALUES (?, 'score_drop', ?, 'high', ?)`,
      [userId, `SPEAR Score dropped by ${Math.round(previousScore - currentScore)} points (from ${Math.round(previousScore)} to ${currentScore}).`,
       JSON.stringify({ previousScore, currentScore, drop: Math.round(previousScore - currentScore) })]
    );
  }

  // High expense ratio alert
  if (incomes.length > 0 && expenses.length > 0) {
    const lastIncome = incomes[incomes.length - 1] || 1;
    const lastExpense = expenses[expenses.length - 1] || 0;
    const ratio = lastExpense / lastIncome;
    if (ratio > ALERT_THRESHOLDS.expenseRatio) {
      run(
        `INSERT INTO alerts (user_id, alert_type, message, severity, data_json) VALUES (?, 'high_expense_ratio', ?, 'medium', ?)`,
        [userId, `Expense ratio is ${(ratio * 100).toFixed(0)}% of income in the latest period. This exceeds the ${(ALERT_THRESHOLDS.expenseRatio * 100).toFixed(0)}% threshold.`,
         JSON.stringify({ ratio, threshold: ALERT_THRESHOLDS.expenseRatio })]
      );
    }
  }

  // Negative trend alert
  if (netFlows.length >= ALERT_THRESHOLDS.negativeTrendPeriods) {
    const recent = netFlows.slice(-ALERT_THRESHOLDS.negativeTrendPeriods);
    let declining = true;
    for (let i = 1; i < recent.length; i++) {
      if (recent[i] >= recent[i - 1]) { declining = false; break; }
    }
    if (declining) {
      run(
        `INSERT INTO alerts (user_id, alert_type, message, severity, data_json) VALUES (?, 'negative_trend', ?, 'high', ?)`,
        [userId, `Net cash flow has declined for ${ALERT_THRESHOLDS.negativeTrendPeriods} consecutive periods. Immediate attention recommended.`,
         JSON.stringify({ recentFlows: recent })]
      );
    }
  }
}

export default { recalculateScore, getLatestScore, getCashFlowAnalytics };
