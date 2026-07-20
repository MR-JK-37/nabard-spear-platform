// Seed script — creates realistic rural micro-enterprise demo data
// Run: node src/db/seed.js

import bcrypt from 'bcryptjs';
import { getDb, run, queryOne } from './database.js';
import { recalculateScore } from '../scoring/engine.js';

function seed() {
  const db = getDb();
  console.log('Seeding database...');

  // Clear existing data
  db.exec('DELETE FROM alerts');
  db.exec('DELETE FROM scores');
  db.exec('DELETE FROM loan_history');
  db.exec('DELETE FROM loan_requests');
  db.exec('DELETE FROM transactions');
  db.exec('DELETE FROM users');

  const hash = (pw) => bcrypt.hashSync(pw, 10);

  // === BANK EMPLOYEES ===
  run(`INSERT INTO users (username, password_hash, role, full_name, employee_id, branch, designation, contact, kyc_status)
    VALUES (?, ?, 'bank_employee', 'Rajesh Kumar Sharma', 'EMP-2024-001', 'Madurai Main Branch', 'Senior Loan Officer', '9876543210', 'verified')`,
    ['rajesh', hash('password123')]);
  
  run(`INSERT INTO users (username, password_hash, role, full_name, employee_id, branch, designation, contact, kyc_status)
    VALUES (?, ?, 'bank_employee', 'Priya Venkatesh', 'EMP-2024-002', 'Thanjavur Branch', 'Branch Manager', '9876543211', 'verified')`,
    ['priya', hash('password123')]);

  // === ENTERPRISE USERS (Rural Micro-Enterprises) ===
  const enterprises = [
    {
      username: 'lakshmi', password: 'password123',
      fullName: 'Lakshmi Devi', entityType: 'individual', sector: 'dairy',
      location: 'Sivaganga, Tamil Nadu', yearsActive: 4.5, contact: '9123456701',
      kycStatus: 'verified', dataCadence: 'monthly', bankAccount: 'XXXX-1234',
      // Stable dairy farmer — should score HIGH (Low Risk)
      income: [18000, 19500, 17000, 20000, 21000, 19000],
      expense: [8000, 8500, 9000, 8200, 8800, 9200],
    },
    {
      username: 'murugan', password: 'password123',
      fullName: 'Murugan K', entityType: 'individual', sector: 'retail',
      location: 'Dindigul, Tamil Nadu', yearsActive: 6, contact: '9123456702',
      kycStatus: 'verified', dataCadence: 'monthly', bankAccount: 'XXXX-2345',
      // Established retail shop — should score HIGH (Low Risk)
      income: [32000, 35000, 33000, 34000, 36000, 38000],
      expense: [14000, 15000, 14500, 15500, 16000, 16500],
    },
    {
      username: 'anitha_shg', password: 'password123',
      fullName: 'Anitha SHG (Thendral Women\'s Group)', entityType: 'shg', sector: 'handicraft',
      location: 'Madurai, Tamil Nadu', yearsActive: 3, memberCount: 12, contact: '9123456703',
      kycStatus: 'verified', dataCadence: 'monthly', bankAccount: 'XXXX-3456',
      // SHG handicraft — moderate with group bonus → Medium Risk
      income: [45000, 38000, 42000, 35000, 48000, 40000],
      expense: [25000, 22000, 28000, 20000, 30000, 26000],
    },
    {
      username: 'selvam', password: 'password123',
      fullName: 'Selvam R', entityType: 'individual', sector: 'agriculture',
      location: 'Thanjavur, Tamil Nadu', yearsActive: 8, contact: '9123456704',
      kycStatus: 'verified', dataCadence: 'monthly', bankAccount: 'XXXX-4567',
      // Farmer with seasonal volatility — Medium Risk
      income: [25000, 8000, 12000, 28000, 6000, 15000],
      expense: [15000, 12000, 10000, 16000, 14000, 11000],
    },
    {
      username: 'kavitha_fpo', password: 'password123',
      fullName: 'Kavitha FPO (Green Valley Producers)', entityType: 'fpo', sector: 'agri-allied',
      location: 'Virudhunagar, Tamil Nadu', yearsActive: 2, memberCount: 25, contact: '9123456705',
      kycStatus: 'verified', dataCadence: 'monthly', bankAccount: 'XXXX-5678',
      // FPO with growing but variable income — Medium Risk
      income: [65000, 55000, 70000, 50000, 75000, 60000],
      expense: [40000, 38000, 45000, 35000, 48000, 42000],
    },
    {
      username: 'ravi', password: 'password123',
      fullName: 'Ravi Chandran', entityType: 'individual', sector: 'poultry',
      location: 'Namakkal, Tamil Nadu', yearsActive: 1, contact: '9123456706',
      kycStatus: 'verified', dataCadence: 'weekly', bankAccount: 'XXXX-6789',
      // New poultry business, high expense ratio — High Risk
      income: [12000, 10000, 8000, 11000, 9000, 7000],
      expense: [10000, 9500, 8500, 10500, 9000, 8000],
    },
    {
      username: 'meena', password: 'password123',
      fullName: 'Meena Kumari', entityType: 'individual', sector: 'food-processing',
      location: 'Salem, Tamil Nadu', yearsActive: 3.5, contact: '9123456707',
      kycStatus: 'verified', dataCadence: 'monthly', bankAccount: 'XXXX-7890',
      // Food processing — steady growth → Low Risk
      income: [22000, 24000, 25000, 26000, 28000, 30000],
      expense: [11000, 11500, 12000, 12500, 13000, 13500],
    },
    {
      username: 'kumar', password: 'password123',
      fullName: 'Kumar S', entityType: 'individual', sector: 'transport',
      location: 'Erode, Tamil Nadu', yearsActive: 0.5, contact: '9123456708',
      kycStatus: 'pending', dataCadence: 'monthly', bankAccount: 'XXXX-8901',
      // New transport business, declining — High Risk
      income: [15000, 14000, 12000, 10000, 9000, 8000],
      expense: [12000, 12500, 11000, 11500, 10000, 10500],
    },
  ];

  const startDate = new Date('2026-01-01');

  for (const e of enterprises) {
    const result = run(
      `INSERT INTO users (username, password_hash, role, full_name, entity_type, sector, location, years_active, member_count, contact, kyc_status, data_cadence, bank_account)
       VALUES (?, ?, 'enterprise_user', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [e.username, hash(e.password), e.fullName, e.entityType, e.sector, e.location,
       e.yearsActive, e.memberCount || 1, e.contact, e.kycStatus, e.dataCadence, e.bankAccount]
    );

    const userId = Number(result.lastInsertRowid);

    // Insert transaction data
    for (let i = 0; i < e.income.length; i++) {
      const periodDate = new Date(startDate);
      periodDate.setMonth(periodDate.getMonth() + i);
      const dateStr = periodDate.toISOString().split('T')[0];

      // Income entry
      run(
        `INSERT INTO transactions (user_id, type, amount, category, source_description, period_date)
         VALUES (?, 'income', ?, 'sales', ?, ?)`,
        [userId, e.income[i], `${e.sector} business income`, dateStr]
      );

      // Expense entry
      run(
        `INSERT INTO transactions (user_id, type, amount, category, source_description, period_date)
         VALUES (?, 'expense', ?, 'operations', ?, ?)`,
        [userId, e.expense[i], `Business operating expenses`, dateStr]
      );
    }

    // Calculate initial score
    recalculateScore(userId);
    console.log(`  ✓ ${e.fullName} (${e.sector}) — seeded with ${e.income.length} periods`);
  }

  // Add some loan history for established users
  // Lakshmi — good repayment history
  const lakshmiId = queryOne("SELECT id FROM users WHERE username = 'lakshmi'").id;
  run(`INSERT INTO loan_history (user_id, amount_sanctioned, tenure_months, interest_rate, disbursal_date, repayment_status, outstanding, decision_by, decision_by_name, decision_type, decision_notes)
    VALUES (?, 50000, 12, 9.5, '2025-06-15', 'closed', 0, 1, 'Rajesh Kumar Sharma', 'approved', 'Good credit history. Dairy business stable.')`,
    [lakshmiId]);
  
  // Murugan — good repayment
  const muruganId = queryOne("SELECT id FROM users WHERE username = 'murugan'").id;
  run(`INSERT INTO loan_history (user_id, amount_sanctioned, tenure_months, interest_rate, disbursal_date, repayment_status, outstanding, decision_by, decision_by_name, decision_type, decision_notes)
    VALUES (?, 100000, 18, 9.5, '2025-03-10', 'on_time', 45000, 1, 'Rajesh Kumar Sharma', 'approved', 'Established retail business. Excellent cash flow.')`,
    [muruganId]);

  // Selvam — delayed repayment
  const selvamId = queryOne("SELECT id FROM users WHERE username = 'selvam'").id;
  run(`INSERT INTO loan_history (user_id, amount_sanctioned, tenure_months, interest_rate, disbursal_date, repayment_status, outstanding, decision_by, decision_by_name, decision_type, decision_notes)
    VALUES (?, 75000, 12, 12.0, '2025-08-01', 'delayed', 60000, 1, 'Rajesh Kumar Sharma', 'conditional', 'Seasonal income. Conditional on crop insurance.')`,
    [selvamId]);

  // Recalculate scores for users with loan history
  recalculateScore(lakshmiId);
  recalculateScore(muruganId);
  recalculateScore(selvamId);

  console.log('\n✅ Seed complete!');
  console.log('\nLogin credentials:');
  console.log('  Bank Employees:  rajesh/password123, priya/password123');
  console.log('  Enterprise Users: lakshmi/password123, murugan/password123, anitha_shg/password123');
  console.log('                    selvam/password123, kavitha_fpo/password123, ravi/password123');
  console.log('                    meena/password123, kumar/password123');
}

seed();
