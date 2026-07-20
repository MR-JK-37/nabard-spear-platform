import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';
import { scoreApi, transactionsApi } from '../../services/api';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Area, AreaChart } from 'recharts';

function ScoreBreakdown({ breakdown }) {
  if (!breakdown?.factors) return null;
  return (
    <div className="info-panel">
      <table className="breakdown-table">
        <thead>
          <tr>
            <th>Factor</th>
            <th>Weight</th>
            <th>Score</th>
            <th>Contribution</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {breakdown.factors.map((f, i) => (
            <tr key={i}>
              <td style={{ fontWeight: 600 }}>{f.name}</td>
              <td>{f.weight}%</td>
              <td>{f.score}/100</td>
              <td>
                <div className="breakdown-bar">
                  <div className={`breakdown-bar-fill ${f.score >= 70 ? 'low' : f.score >= 40 ? 'medium' : 'high'}`} style={{ width: `${f.score}%` }} />
                </div>
              </td>
              <td style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', maxWidth: 200 }}>{f.explanation}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ marginTop: 12, fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)' }}>
        Thresholds: Low Risk {breakdown.thresholds?.low} | Medium Risk {breakdown.thresholds?.medium} | High Risk {breakdown.thresholds?.high}
      </div>
    </div>
  );
}

function generateHealthTip(summary, score) {
  if (!summary?.periods?.length) return null;
  const periods = summary.periods;
  const last = periods[periods.length - 1];
  const prev = periods.length > 1 ? periods[periods.length - 2] : null;

  if (prev && last) {
    const expenseChange = ((last.expense - prev.expense) / prev.expense * 100).toFixed(0);
    if (expenseChange > 15) {
      return { icon: '', text: `Your expenses increased by ${expenseChange}% this period compared to last. Review your spending categories for potential savings.`, type: 'warning' };
    }
  }
  if (score?.totalScore >= 70) {
    return { icon: '', text: 'Your financial health is strong! Consistent income and disciplined expenses are keeping your score in the Low Risk zone.', type: 'success' };
  }
  if (periods.length >= 3) {
    const recentIncomes = periods.slice(-3).map(p => p.income);
    const isConsistent = recentIncomes.every(i => Math.abs(i - recentIncomes[0]) / recentIncomes[0] < 0.15);
    if (isConsistent) {
      return { icon: '', text: 'Your income has been consistent for 3 periods — this stability improves your SPEAR Score. Keep it up!', type: 'success' };
    }
  }
  if (last && last.netFlow < 0) {
    return { icon: '', text: 'Your expenses exceeded income this period. Try to reduce non-essential costs to maintain positive cash flow.', type: 'warning' };
  }
  return { icon: '', text: 'Regular data entry helps build a more accurate financial profile. Log your income and expenses consistently for the best score.', type: 'info' };
}

export default function EnterpriseDashboard() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [score, setScore] = useState(null);
  const [summary, setSummary] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      scoreApi.get(),
      transactionsApi.summary(),
      scoreApi.analytics(),
    ]).then(([s, sum, an]) => {
      setScore(s);
      setSummary(sum);
      setAnalytics(an);
    }).catch(console.error)
    .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading-overlay"><div className="spinner"></div></div>;

  const chartData = [
    ...(analytics?.periods || []).map(p => ({
      period: p.period?.slice(0, 7),
      [t('enterprise.addIncome').replace('Add ', '').replace('சேர் ', '') || 'Income']: p.income,
      [t('enterprise.addExpense').replace('Add ', '').replace('சேர் ', '') || 'Expense']: p.expense,
      'Net': p.netFlow,
    })),
    ...(analytics?.projection?.projected || []).map(p => ({
      period: p.period?.slice(0, 7) + ' (P)',
      'Projected Income': p.income,
      'Projected Expense': p.expense,
      'Projected Net': p.netFlow,
    })),
  ];

  const riskFlag = score?.riskFlag || 'high';
  const healthTip = generateHealthTip(summary, score);
  const lastPeriod = summary?.periods?.[summary.periods.length - 1];

  return (
    <div>
      {/* Summary Stats */}
      <div className="stats-grid">
        <div className="stat-tile">
          <div className="stat-label">{t('dashboard.currentPeriod')} Income</div>
          <div className="stat-value" style={{ color: 'var(--color-primary)' }}>
            ₹{(lastPeriod?.income || 0).toLocaleString('en-IN')}
          </div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">{t('dashboard.currentPeriod')} Expense</div>
          <div className="stat-value">
            ₹{(lastPeriod?.expense || 0).toLocaleString('en-IN')}
          </div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">{t('dashboard.profitLoss')}</div>
          <div className="stat-value" style={{ color: (lastPeriod?.netFlow || 0) >= 0 ? 'var(--color-success)' : 'var(--color-error)' }}>
            {(lastPeriod?.netFlow || 0) >= 0 ? '+' : ''}₹{(lastPeriod?.netFlow || 0).toLocaleString('en-IN')}
          </div>
        </div>
        <div className="stat-tile clickable" onClick={() => navigate('/enterprise/data-entry')}>
          <div className="stat-label">{t('dashboard.quickAdd')}</div>
          <div className="stat-value" style={{ fontSize: 'var(--font-size-xl)' }}>{t('nav.dataEntry')}</div>
        </div>
      </div>

      {/* Score + Health Tip Row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)', marginBottom: 'var(--space-xl)' }}>
        {/* SPEAR Score Card */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">{t('enterprise.yourScore')}</span>
            <button className="info-trigger" onClick={() => setShowBreakdown(!showBreakdown)} title="View score breakdown">i</button>
          </div>
          <div className="card-body">
            <div className="score-display">
              <div className={`score-circle ${riskFlag}`}>
                <span>{score?.totalScore || 0}</span>
                <span className="score-label">/ 100</span>
              </div>
              <div>
                <div className={`risk-badge ${riskFlag}`}>
                  {riskFlag === 'low' ? t('common.low') : riskFlag === 'medium' ? t('common.medium') : t('common.high')}
                </div>
                <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: 8 }}>
                  {score?.calculatedAt ? `Updated: ${new Date(score.calculatedAt).toLocaleDateString()}` : ''}
                </p>
              </div>
            </div>
            {showBreakdown && <div style={{ marginTop: 16 }}><ScoreBreakdown breakdown={score?.breakdown} /></div>}
          </div>
        </div>

        {/* Health Tip */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">{t('dashboard.healthTip')}</span>
          </div>
          <div className="card-body" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            {healthTip && (
              <>
                <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', lineHeight: 1.6 }}>
                  {healthTip.text}
                </p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Cash Flow Chart */}
      <div className="card" style={{ marginBottom: 'var(--space-xl)' }}>
        <div className="card-header">
          <span className="card-title">{t('dashboard.incomeVsExpense')}</span>
          <button className="info-trigger" title="Chart shows actual income/expense and projected trends">i</button>
        </div>
        <div className="card-body">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={320}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1A6B8A" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#1A6B8A" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D4A843" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#D4A843" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-light)" />
                <XAxis dataKey="period" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} tickFormatter={v => `₹${(v / 1000).toFixed(0)}K`} />
                <Tooltip formatter={(v) => `₹${v?.toLocaleString('en-IN')}`} />
                <Legend />
                <Area type="monotone" dataKey="Income" stroke="#1A6B8A" fill="url(#incomeGrad)" strokeWidth={2} />
                <Area type="monotone" dataKey="Expense" stroke="#D4A843" fill="url(#expenseGrad)" strokeWidth={2} />
                <Line type="monotone" dataKey="Net" stroke="#0B3D5B" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="Projected Income" stroke="#1A6B8A" strokeWidth={2} strokeDasharray="6 3" dot={false} />
                <Line type="monotone" dataKey="Projected Expense" stroke="#D4A843" strokeWidth={2} strokeDasharray="6 3" dot={false} />
                <Line type="monotone" dataKey="Projected Net" stroke="#0B3D5B" strokeWidth={2} strokeDasharray="6 3" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty-state">
              <div className="empty-state-title">{t('common.noData')}</div>
              <p className="text-sm text-muted">Start logging your income and expenses to see trends.</p>
            </div>
          )}
          {analytics?.projection?.method === 'weighted_moving_average' && (
            <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: 8, fontStyle: 'italic' }}>
              Dashed lines show projected values (weighted moving average). {analytics.projection.note}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
