-- NABARD Cash Flow Prediction & Risk Flagging System
-- SQLite Schema v1

-- Users table: single table for both bank employees and enterprise users
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('bank_employee', 'enterprise_user')),
  full_name TEXT NOT NULL,
  entity_type TEXT CHECK(entity_type IN ('individual', 'shg', 'fpo')),
  sector TEXT,
  location TEXT,
  years_active REAL DEFAULT 0,
  member_count INTEGER DEFAULT 1,
  contact TEXT,
  kyc_status TEXT DEFAULT 'pending' CHECK(kyc_status IN ('pending', 'verified', 'rejected')),
  data_cadence TEXT DEFAULT 'monthly' CHECK(data_cadence IN ('daily', 'weekly', 'monthly')),
  language_pref TEXT DEFAULT 'en',
  bank_account TEXT,
  -- Bank employee specific fields
  employee_id TEXT,
  branch TEXT,
  designation TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Transactions table: income and expense entries
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('income', 'expense')),
  amount REAL NOT NULL CHECK(amount >= 0),
  category TEXT,
  source_description TEXT,
  note TEXT,
  period_date DATE NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Scores table: cached SPEAR scores with full breakdowns
CREATE TABLE IF NOT EXISTS scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  total_score REAL NOT NULL DEFAULT 0,
  risk_flag TEXT NOT NULL DEFAULT 'high' CHECK(risk_flag IN ('low', 'medium', 'high')),
  income_stability REAL DEFAULT 0,
  expense_discipline REAL DEFAULT 0,
  cash_flow_trend REAL DEFAULT 0,
  repayment_history REAL DEFAULT 0,
  business_tenure REAL DEFAULT 0,
  sector_modifier REAL DEFAULT 0,
  entity_modifier REAL DEFAULT 0,
  breakdown_json TEXT,
  calculated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Loan requests table: applications submitted by enterprise users
CREATE TABLE IF NOT EXISTS loan_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  amount REAL NOT NULL CHECK(amount > 0),
  purpose TEXT NOT NULL,
  tenure_months INTEGER NOT NULL CHECK(tenure_months > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'conditional', 'rejected', 'referred')),
  risk_flag_at_apply TEXT,
  score_at_apply REAL,
  guarantor_name TEXT,
  guarantor_contact TEXT,
  collateral_notes TEXT,
  consent_given INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Loan history table: decisions and disbursement records (audit trail)
CREATE TABLE IF NOT EXISTS loan_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  loan_request_id INTEGER,
  amount_sanctioned REAL,
  tenure_months INTEGER,
  interest_rate REAL,
  disbursal_date DATE,
  repayment_status TEXT DEFAULT 'pending' CHECK(repayment_status IN ('pending', 'on_time', 'delayed', 'defaulted', 'closed')),
  outstanding REAL DEFAULT 0,
  decision_by INTEGER,
  decision_by_name TEXT,
  decision_type TEXT CHECK(decision_type IN ('approved', 'conditional', 'rejected', 'referred')),
  decision_notes TEXT,
  formalities_json TEXT,
  kfs_json TEXT,
  referral_type TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (loan_request_id) REFERENCES loan_requests(id),
  FOREIGN KEY (decision_by) REFERENCES users(id)
);

-- Alerts table: early warnings and notifications
CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  alert_type TEXT NOT NULL CHECK(alert_type IN ('score_drop', 'negative_trend', 'high_expense_ratio', 'anomaly')),
  message TEXT NOT NULL,
  severity TEXT DEFAULT 'medium' CHECK(severity IN ('low', 'medium', 'high')),
  is_read INTEGER DEFAULT 0,
  data_json TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_period ON transactions(user_id, period_date);
CREATE INDEX IF NOT EXISTS idx_scores_user_id ON scores(user_id);
CREATE INDEX IF NOT EXISTS idx_loan_requests_user_id ON loan_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_loan_requests_status ON loan_requests(status);
CREATE INDEX IF NOT EXISTS idx_loan_history_user_id ON loan_history(user_id);
CREATE INDEX IF NOT EXISTS idx_alerts_user_id ON alerts(user_id, is_read);
