import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { customersApi } from '../../services/api';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';

export default function BankDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    customersApi.dashboardStats().then(setStats).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading-overlay"><div className="spinner"></div></div>;
  if (!stats) return <div className="empty-state"><div className="empty-state-title">Unable to load dashboard</div></div>;

  const riskChartData = [
    { name: 'Low Risk', value: stats.riskBreakdown.low, color: 'var(--color-risk-low)' },
    { name: 'Medium Risk', value: stats.riskBreakdown.medium, color: 'var(--color-risk-medium)' },
    { name: 'High Risk', value: stats.riskBreakdown.high, color: 'var(--color-risk-high)' },
  ];

  const totalRisk = riskChartData.reduce((s, r) => s + r.value, 0) || 1;

  return (
    <div>
      {/* Summary Tiles */}
      <div className="stats-grid">
        <div className="stat-tile">
          <div className="stat-label">Total Customers</div>
          <div className="stat-value">{stats.totalCustomers}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">Active Loans</div>
          <div className="stat-value">{stats.activeLoans}</div>
        </div>
        <div className="stat-tile clickable" onClick={() => document.getElementById('loan-requests')?.scrollIntoView({ behavior: 'smooth' })}>
          <div className="stat-label">New Loan Requests</div>
          <div className="stat-value" style={{ color: stats.pendingRequests > 0 ? 'var(--color-secondary-dark)' : 'inherit' }}>
            {stats.pendingRequests}
          </div>
          {stats.pendingRequests > 0 && <div className="stat-change" style={{ color: 'var(--color-secondary-dark)' }}>Click to review ↓</div>}
        </div>
        <div className="stat-tile">
          <div className="stat-label">Total Disbursed</div>
          <div className="stat-value">₹{(stats.totalDisbursed || 0).toLocaleString('en-IN')}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-label">NPA / At-Risk</div>
          <div className="stat-value" style={{ color: stats.npaCount > 0 ? 'var(--color-risk-high)' : 'var(--color-risk-low)' }}>
            {stats.npaCount}
          </div>
        </div>
      </div>

      {/* Risk Breakdown + Loan Requests Row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: 'var(--space-md)', marginBottom: 'var(--space-xl)' }}>
        {/* Portfolio Risk Chart */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Portfolio Risk Breakdown</span>
            <button className="info-trigger" title="Distribution of customers by risk level">i</button>
          </div>
          <div className="card-body">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={riskChartData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-light)" />
                <XAxis type="number" tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 12 }} width={90} />
                <Tooltip />
                <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                  {riskChartData.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div style={{ display: 'flex', gap: 16, marginTop: 12, fontSize: 'var(--font-size-xs)' }}>
              {riskChartData.map(r => (
                <span key={r.name} style={{ color: r.color, fontWeight: 600 }}>
                  {r.name}: {r.value} ({((r.value / totalRisk) * 100).toFixed(0)}%)
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* New Loan Requests Panel */}
        <div className="card" id="loan-requests">
          <div className="card-header">
            <span className="card-title">New Loan Requests</span>
            <span className="nav-badge" style={{ background: stats.pendingRequests > 0 ? 'var(--color-secondary)' : 'var(--color-border)', color: stats.pendingRequests > 0 ? 'var(--color-primary-dark)' : 'var(--color-text-muted)', padding: '2px 10px', borderRadius: 'var(--radius-full)', fontWeight: 700, fontSize: 'var(--font-size-xs)' }}>
              {stats.pendingRequests}
            </span>
          </div>
          <div className="card-body" style={{ maxHeight: 300, overflowY: 'auto' }}>
            {stats.loanRequests?.length > 0 ? (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Amount</th>
                    <th>Purpose</th>
                    <th>Score</th>
                    <th>Risk</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {stats.loanRequests.map(lr => (
                    <tr key={lr.id}>
                      <td style={{ fontWeight: 600 }}>{lr.full_name}</td>
                      <td>₹{lr.amount?.toLocaleString('en-IN')}</td>
                      <td className="text-sm">{lr.purpose}</td>
                      <td style={{ fontWeight: 700 }}>{lr.score ?? '—'}</td>
                      <td><span className={`risk-badge ${lr.risk_flag || 'high'}`}>{lr.risk_flag || 'N/A'}</span></td>
                      <td>
                        <button className="btn btn-primary btn-sm" onClick={() => navigate(`/bank/customers/${lr.user_id}`)}>
                          Review
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="empty-state" style={{ padding: 24 }}>
                <p className="text-sm text-muted">No pending loan requests</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Early Warning Alerts */}
      <div className="card">
        <div className="card-header">
          <span className="card-title">Early Warning Alerts</span>
          <button className="info-trigger" title="Customers whose score dropped significantly or whose cash flow trend turned negative">i</button>
        </div>
        <div className="card-body">
          {stats.alerts?.length > 0 ? (
            stats.alerts.slice(0, 8).map((alert, i) => (
              <div key={i} className={`alert-item ${alert.severity}`}>
                <div className="alert-content">
                  <div className="alert-title">{alert.full_name}</div>
                  <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', marginTop: 2 }}>
                    {alert.message}
                  </div>
                  <div className="alert-meta">{new Date(alert.created_at).toLocaleDateString()}</div>
                </div>
                <button className="btn btn-sm btn-secondary" onClick={() => navigate(`/bank/customers/${alert.user_id}`)}>
                  View
                </button>
              </div>
            ))
          ) : (
            <div className="empty-state" style={{ padding: 24 }}>
              <p className="text-sm text-muted">No active alerts. Portfolio health is stable.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
