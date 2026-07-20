// Individual factor calculation functions for the SPEAR Score
// Each function returns { score: 0-100, explanation: string }

import { SECTOR_ADJUSTMENTS, ENTITY_BONUSES, tenureScore } from './config.js';

/**
 * Income Stability: measures consistency of income over periods
 * Uses coefficient of variation (lower = more stable = higher score)
 */
export function calcIncomeStability(incomes) {
  if (!incomes || incomes.length < 2) {
    return { score: 50, explanation: 'Insufficient income data for stability assessment. Default score applied.' };
  }

  const mean = incomes.reduce((a, b) => a + b, 0) / incomes.length;
  if (mean === 0) {
    return { score: 10, explanation: 'No income recorded across periods.' };
  }

  const variance = incomes.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / incomes.length;
  const stdDev = Math.sqrt(variance);
  const cv = stdDev / mean; // Coefficient of variation

  // CV of 0 = perfect stability (score 100), CV of 1+ = very unstable (score ~10)
  const score = Math.max(10, Math.min(100, Math.round(100 - (cv * 80))));
  
  let explanation;
  if (cv < 0.15) {
    explanation = `Very stable income. Variation of only ${(cv * 100).toFixed(1)}% across ${incomes.length} periods.`;
  } else if (cv < 0.30) {
    explanation = `Moderately stable income. Variation of ${(cv * 100).toFixed(1)}% across ${incomes.length} periods.`;
  } else if (cv < 0.50) {
    explanation = `Variable income. ${(cv * 100).toFixed(1)}% variation suggests seasonal or irregular earnings.`;
  } else {
    explanation = `Highly variable income. ${(cv * 100).toFixed(1)}% variation indicates significant instability.`;
  }

  return { score, explanation };
}

/**
 * Expense Discipline: measures expense-to-income ratio trend
 * Lower and stable ratio = better discipline = higher score
 */
export function calcExpenseDiscipline(incomes, expenses) {
  if (!incomes || !expenses || incomes.length < 2) {
    return { score: 50, explanation: 'Insufficient data for expense discipline assessment.' };
  }

  const len = Math.min(incomes.length, expenses.length);
  const ratios = [];
  for (let i = 0; i < len; i++) {
    const income = incomes[i] || 1;
    ratios.push(expenses[i] / income);
  }

  const avgRatio = ratios.reduce((a, b) => a + b, 0) / ratios.length;

  // Score based on average ratio: 0.5 ratio = great (score ~90), 1.0 = bad (score ~20)
  let score;
  if (avgRatio <= 0.3) score = 100;
  else if (avgRatio <= 0.5) score = 90;
  else if (avgRatio <= 0.65) score = 75;
  else if (avgRatio <= 0.8) score = 55;
  else if (avgRatio <= 0.95) score = 35;
  else score = 15;

  // Bonus/penalty for trend direction
  if (ratios.length >= 3) {
    const recentAvg = ratios.slice(-2).reduce((a, b) => a + b, 0) / 2;
    const olderAvg = ratios.slice(0, -2).reduce((a, b) => a + b, 0) / Math.max(1, ratios.length - 2);
    if (recentAvg < olderAvg - 0.05) score = Math.min(100, score + 8); // Improving
    else if (recentAvg > olderAvg + 0.05) score = Math.max(10, score - 8); // Worsening
  }

  let explanation;
  if (avgRatio <= 0.5) {
    explanation = `Excellent expense discipline. Average expense-to-income ratio: ${(avgRatio * 100).toFixed(0)}%. Majority of income is retained.`;
  } else if (avgRatio <= 0.75) {
    explanation = `Moderate expense discipline. Average ratio: ${(avgRatio * 100).toFixed(0)}%. Some room for savings improvement.`;
  } else {
    explanation = `High expense ratio: ${(avgRatio * 100).toFixed(0)}%. Expenses consume most of income, limiting savings capacity.`;
  }

  return { score: Math.round(score), explanation };
}

/**
 * Cash Flow Trend: direction of net cash flow over recent periods
 * Improving trend = higher score
 */
export function calcCashFlowTrend(netFlows) {
  if (!netFlows || netFlows.length < 2) {
    return { score: 50, explanation: 'Insufficient data to assess cash flow trend.' };
  }

  // Simple linear regression slope
  const n = netFlows.length;
  const xMean = (n - 1) / 2;
  const yMean = netFlows.reduce((a, b) => a + b, 0) / n;

  let numerator = 0;
  let denominator = 0;
  for (let i = 0; i < n; i++) {
    numerator += (i - xMean) * (netFlows[i] - yMean);
    denominator += Math.pow(i - xMean, 2);
  }

  const slope = denominator !== 0 ? numerator / denominator : 0;
  const normalizedSlope = yMean !== 0 ? slope / Math.abs(yMean) : 0;

  // Score: positive slope = good (up to 100), negative = bad (down to 10)
  let score;
  if (normalizedSlope > 0.1) score = 95;
  else if (normalizedSlope > 0.05) score = 85;
  else if (normalizedSlope > 0.01) score = 70;
  else if (normalizedSlope > -0.01) score = 55;
  else if (normalizedSlope > -0.05) score = 40;
  else if (normalizedSlope > -0.1) score = 25;
  else score = 15;

  let explanation;
  if (normalizedSlope > 0.01) {
    explanation = `Positive cash flow trend. Net earnings improving over the last ${n} periods.`;
  } else if (normalizedSlope > -0.01) {
    explanation = `Flat cash flow trend. Net earnings are relatively stable.`;
  } else {
    explanation = `Declining cash flow trend. Net earnings have been decreasing over the last ${n} periods.`;
  }

  return { score: Math.round(score), explanation };
}

/**
 * Repayment History: on-time repayment percentage
 * Highest weighted factor — strongest real-world predictor
 */
export function calcRepaymentHistory(loans) {
  if (!loans || loans.length === 0) {
    return { score: 60, explanation: 'No prior loan history. Default neutral score applied. Building repayment history will improve this factor.' };
  }

  const total = loans.length;
  const onTime = loans.filter(l => l.repayment_status === 'on_time' || l.repayment_status === 'closed').length;
  const delayed = loans.filter(l => l.repayment_status === 'delayed').length;
  const defaulted = loans.filter(l => l.repayment_status === 'defaulted').length;

  const onTimeRatio = onTime / total;
  let score;

  if (defaulted > 0) {
    score = Math.max(5, 30 - (defaulted * 15)); // Heavy penalty for defaults
  } else if (delayed > 0) {
    score = Math.max(30, 80 - (delayed * 12)); // Moderate penalty for delays
  } else {
    score = 85 + Math.min(15, onTime * 5); // Reward for consistent on-time
  }

  score = Math.min(100, Math.max(5, Math.round(score)));

  let explanation = `Loan history: ${total} loan(s) — ${onTime} on-time, ${delayed} delayed, ${defaulted} defaulted. `;
  if (defaulted > 0) {
    explanation += 'Defaults significantly impact creditworthiness.';
  } else if (delayed > 0) {
    explanation += 'Late payments reduce score. Consistent on-time repayment will improve this.';
  } else if (total > 0) {
    explanation += 'Excellent repayment track record.';
  }

  return { score, explanation };
}

/**
 * Business Tenure: years active → score with diminishing returns
 */
export function calcBusinessTenure(yearsActive) {
  const score = tenureScore(yearsActive || 0);
  
  let explanation;
  if (yearsActive >= 5) {
    explanation = `${yearsActive} years in business. Established enterprise with strong track record.`;
  } else if (yearsActive >= 2) {
    explanation = `${yearsActive} years in business. Growing enterprise with developing stability.`;
  } else if (yearsActive > 0) {
    explanation = `${yearsActive} year(s) in business. Newer enterprise — score will improve with continued operation.`;
  } else {
    explanation = 'New enterprise with no operating history. Tenure score will improve over time.';
  }

  return { score, explanation };
}

/**
 * Sector Risk: adjustment based on business sector volatility
 */
export function calcSectorModifier(sector) {
  const key = (sector || 'other').toLowerCase().replace(/\s+/g, '-');
  const adjustment = SECTOR_ADJUSTMENTS[key] ?? 0;
  const score = Math.max(10, Math.min(100, 60 + adjustment * 4));

  const sectorName = sector || 'Unknown';
  let explanation;
  if (adjustment > 0) {
    explanation = `${sectorName} sector tends to have stable cash flows (+${adjustment} adjustment).`;
  } else if (adjustment < 0) {
    explanation = `${sectorName} sector has seasonal/volatile cash flow patterns (${adjustment} adjustment). This is accounted for in the score.`;
  } else {
    explanation = `${sectorName} sector has neutral risk profile.`;
  }

  return { score, explanation };
}

/**
 * Entity Type: bonus for group-based entities (SHG/FPO)
 */
export function calcEntityModifier(entityType) {
  const key = (entityType || 'individual').toLowerCase();
  const bonus = ENTITY_BONUSES[key] ?? 0;
  const score = Math.max(10, Math.min(100, 55 + bonus * 8));

  let explanation;
  if (key === 'shg') {
    explanation = 'Self-Help Group (SHG) entity. Group accountability and joint liability historically result in lower default rates (+bonus applied).';
  } else if (key === 'fpo') {
    explanation = 'Farmer Producer Organisation (FPO). Collective structure provides operational stability (+bonus applied).';
  } else {
    explanation = 'Individual enterprise. No group accountability modifier applied.';
  }

  return { score, explanation };
}
