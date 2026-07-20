// SPEAR Score Configuration
// Sustainable Predictive Enterprise Assessment Rating

// Factor weights (must sum to 1.0)
export const FACTOR_WEIGHTS = {
  incomeStability: 0.20,
  expenseDiscipline: 0.15,
  cashFlowTrend: 0.20,
  repaymentHistory: 0.25,
  businessTenure: 0.10,
  sectorModifier: 0.05,
  entityModifier: 0.05,
};

// Risk flag thresholds
export const RISK_THRESHOLDS = {
  low: 70,    // score >= 70 → Low Risk
  medium: 40, // score >= 40 → Medium Risk
  // score < 40 → High Risk
};

// Sector volatility adjustments (added to base sector score)
// Base sector score is 50/100, then adjusted
export const SECTOR_ADJUSTMENTS = {
  'agriculture':    -8,  // High seasonal volatility
  'agri-allied':    -5,
  'dairy':          -3,
  'poultry':        -4,
  'fisheries':      -4,
  'retail':          5,  // Steady cash flows
  'handicraft':      3,
  'handloom':        2,
  'food-processing': 3,
  'services':        5,
  'transport':       1,
  'other':           0,
};

// Entity type bonuses (reflects group accountability)
export const ENTITY_BONUSES = {
  'shg': 5,        // Self-Help Groups have lower default rates
  'fpo': 4,        // Farmer Producer Organizations
  'individual': 0, // No bonus
};

// Business tenure scoring: years → score (0-100)
// Diminishing returns capped at 5 years
export function tenureScore(years) {
  if (years <= 0) return 20;
  if (years >= 5) return 100;
  // Linear interpolation: 0yr=20, 5yr=100
  return Math.round(20 + (years / 5) * 80);
}

// Anomaly detection threshold
export const ANOMALY_THRESHOLD = 2.5; // Standard deviations from mean

// Alert thresholds
export const ALERT_THRESHOLDS = {
  scoreDrop: 15,          // Alert if score drops by this many points
  expenseRatio: 0.85,     // Alert if expense/income ratio exceeds this
  negativeTrendPeriods: 3, // Alert after N consecutive declining periods
};

// Default interest rates by risk tier (for KFS)
export const INTEREST_RATES = {
  low: 9.5,       // % p.a.
  medium: 12.0,
  high: 15.0,
};
