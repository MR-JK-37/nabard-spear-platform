import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { customersApi, loansApi } from '../../services/api';
import { AreaChart, Area, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

function ScoreBreakdown({ breakdown }) {
  if (!breakdown?.factors) return null;
  return (
    <div className="info-panel">
      <table className="breakdown-table">
        <thead><tr><th>Factor</th><th>Weight</th><th>Score</th><th>Visual</th><th>Explanation</th></tr></thead>
        <tbody>
          {breakdown.factors.map((f, i) => (
            <tr key={i}>
              <td style={{ fontWeight: 600 }}>{f.name}</td>
              <td>{f.weight}%</td>
              <td>{f.score}/100</td>
              <td><div className="breakdown-bar"><div className={`breakdown-bar-fill ${f.score >= 70 ? 'low' : f.score >= 40 ? 'medium' : 'high'}`} style={{ width: `${f.score}%` }} /></div></td>
              <td style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-secondary)', maxWidth: 220 }}>{f.explanation}</td>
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

function LoanDecisionPanel({ request, customer, score, onDecision }) {
  const [loading, setLoading] = useState(false);
  const [showKfs, setShowKfs] = useState(false);
  const [notes, setNotes] = useState('');
  const [toast, setToast] = useState(null);
  // Conditional approval options
  const [selectedFormalities, setSelectedFormalities] = useState([]);
  const [reducedAmount, setReducedAmount] = useState(Math.round(request.amount * 0.7));
  // High risk options
  const [selectedReferral, setSelectedReferral] = useState('');

  const risk = score?.riskFlag || 'high';
  const rate = risk === 'low' ? 9.5 : risk === 'medium' ? 12.0 : 15.0;
  const emi = (amt, tenure, r) => {
    const mr = r / 1200;
    return Math.round(amt * mr * Math.pow(1 + mr, tenure) / (Math.pow(1 + mr, tenure) - 1));
  };

  const formalities = [
    { id: 'reduced_amount', label: `Reduced sanctioned amount (₹${reducedAmount.toLocaleString('en-IN')} instead of ₹${request.amount.toLocaleString('en-IN')})` },
    { id: 'co_guarantor', label: 'Co-guarantor / SHG group guarantee required' },
    { id: 'step_up', label: 'Step-up disbursal: 50% now, 50% after 3 months good repayment' },
    { id: 'shorter_tenure', label: `Shorter tenure (${Math.max(3, Math.floor(request.tenure_months * 0.6))} months instead of ${request.tenure_months})` },
  ];

  const referralOptions = [
    { id: 'shg_jlg', icon: '', title: 'Refer to SHG/JLG Lending', desc: 'Recommend joint liability group route for better credit access.' },
    { id: 'nabard_scheme', icon: '', title: 'NABARD-Refinanced Scheme', desc: 'Route through NABARD-refinanced microfinance institution.' },
    { id: 'counseling', icon: '', title: 'Financial Literacy Program', desc: 'Recommend financial literacy counseling before reapplication.' },
    { id: 'starter_loan', icon: '', title: 'Starter Loan (₹5,000)', desc: 'Small pilot loan to build repayment history.' },
  ];

  async function handleDecision(decisionType) {
    setLoading(true);
    try {
      const payload = { decisionType, notes };
      if (decisionType === 'approved') {
        payload.amountSanctioned = request.amount;
        payload.tenureMonths = request.tenure_months;
        payload.interestRate = rate;
      }
      if (decisionType === 'conditional') {
        payload.amountSanctioned = selectedFormalities.includes('reduced_amount') ? reducedAmount : request.amount;
        payload.tenureMonths = selectedFormalities.includes('shorter_tenure') ? Math.max(3, Math.floor(request.tenure_months * 0.6)) : request.tenure_months;
        payload.interestRate = rate;
        payload.formalities = selectedFormalities;
      }
      if (decisionType === 'referred') {
        payload.referralType = selectedReferral;
      }

      const result = await loansApi.decide(request.id, payload);
      setShowKfs(result.kfs);
      setToast({ type: 'success', message: `Decision recorded: ${decisionType}` });
      if (onDecision) onDecision();
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    } finally {
      setLoading(false);
      setTimeout(() => setToast(null), 5000);
    }
  }

  return (
    <div className="card" style={{ borderLeft: `4px solid ${risk === 'low' ? 'var(--color-risk-low)' : risk === 'medium' ? 'var(--color-risk-medium)' : 'var(--color-risk-high)'}` }}>
      <div className="card-header">
        <span className="card-title">Loan Decision — ₹{request.amount?.toLocaleString('en-IN')}</span>
        <span className={`risk-badge ${risk}`}>{risk} Risk</span>
      </div>
      <div className="card-body">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16, marginBottom: 20 }}>
          <div><div className="stat-label">Requested Amount</div><div style={{ fontWeight: 700, fontSize: 'var(--font-size-lg)' }}>₹{request.amount?.toLocaleString('en-IN')}</div></div>
          <div><div className="stat-label">Purpose</div><div style={{ fontWeight: 600 }}>{request.purpose}</div></div>
          <div><div className="stat-label">Tenure</div><div style={{ fontWeight: 600 }}>{request.tenure_months} months</div></div>
        </div>

        {/* LOW RISK — Direct Approval */}
        {risk === 'low' && !showKfs && (
          <>
            <div className="kfs-card" style={{ marginBottom: 16 }}>
              <div className="kfs-title">Key Fact Statement (KFS) Preview</div>
              <div className="kfs-grid">
                <div className="kfs-item"><span className="kfs-label">Amount</span><span className="kfs-value">₹{request.amount?.toLocaleString('en-IN')}</span></div>
                <div className="kfs-item"><span className="kfs-label">Tenure</span><span className="kfs-value">{request.tenure_months} months</span></div>
                <div className="kfs-item"><span className="kfs-label">Interest Rate</span><span className="kfs-value">{rate}% p.a.</span></div>
                <div className="kfs-item"><span className="kfs-label">Est. EMI</span><span className="kfs-value">₹{emi(request.amount, request.tenure_months, rate).toLocaleString('en-IN')}</span></div>
                <div className="kfs-item"><span className="kfs-label">Total Repayment</span><span className="kfs-value">₹{(emi(request.amount, request.tenure_months, rate) * request.tenure_months).toLocaleString('en-IN')}</span></div>
                <div className="kfs-item"><span className="kfs-label">Cooling-Off Period</span><span className="kfs-value">3 days</span></div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <span style={{ fontSize: 'var(--font-size-sm)' }}>KYC Confirmed</span>
              <span style={{ fontSize: 'var(--font-size-sm)' }}>Bank Account Verified</span>
              <span style={{ fontSize: 'var(--font-size-sm)' }}>Loan Agreement Generated</span>
            </div>
            <div className="form-group">
              <label className="form-label">Decision Notes</label>
              <textarea className="form-textarea" value={notes} onChange={e => setNotes(e.target.value)} rows={2} placeholder="Optional notes for audit trail" />
            </div>
            <button className="btn btn-success btn-lg" onClick={() => handleDecision('approved')} disabled={loading}>
              {loading ? 'Processing...' : 'Approve Loan'}
            </button>
          </>
        )}

        {/* MEDIUM RISK — Conditional Approval */}
        {risk === 'medium' && !showKfs && (
          <>
            <div style={{ background: 'var(--color-risk-medium-bg)', padding: 12, borderRadius: 'var(--radius-md)', marginBottom: 16, fontSize: 'var(--font-size-sm)' }}>
              <strong>Conditional Approval Required.</strong> Select formalities before approving.
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
              {formalities.map(f => (
                <label key={f.id} className="form-checkbox" style={{ padding: 12, border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)' }}>
                  <input type="checkbox" checked={selectedFormalities.includes(f.id)} onChange={e => {
                    if (e.target.checked) setSelectedFormalities(prev => [...prev, f.id]);
                    else setSelectedFormalities(prev => prev.filter(x => x !== f.id));
                  }} />
                  <span>{f.label}</span>
                </label>
              ))}
            </div>
            <div className="form-group">
              <label className="form-label">Decision Notes</label>
              <textarea className="form-textarea" value={notes} onChange={e => setNotes(e.target.value)} rows={2} placeholder="Explain conditions" />
            </div>
            <button className="btn btn-warning btn-lg" onClick={() => handleDecision('conditional')} disabled={loading || selectedFormalities.length === 0}>
              {loading ? 'Processing...' : 'Approve with Conditions'}
            </button>
          </>
        )}

        {/* HIGH RISK — Supportive Alternatives */}
        {risk === 'high' && !showKfs && (
          <>
            <div style={{ background: 'var(--color-risk-high-bg)', padding: 12, borderRadius: 'var(--radius-md)', marginBottom: 16, fontSize: 'var(--font-size-sm)' }}>
              <strong>Not eligible under current policy.</strong> Select a supportive alternative pathway.
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
              {referralOptions.map(opt => (
                <div key={opt.id} className={`decision-card ${selectedReferral === opt.id ? 'selected' : ''}`} onClick={() => setSelectedReferral(opt.id)}>
                  <div className="decision-card-title">{opt.title}</div>
                  <div className="decision-card-desc">{opt.desc}</div>
                </div>
              ))}
            </div>
            <div className="form-group">
              <label className="form-label">Decision Notes</label>
              <textarea className="form-textarea" value={notes} onChange={e => setNotes(e.target.value)} rows={2} placeholder="Explain referral reasoning" />
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn btn-danger" onClick={() => handleDecision('rejected')} disabled={loading}>
                Reject
              </button>
              <button className="btn btn-secondary" onClick={() => handleDecision('referred')} disabled={loading || !selectedReferral}>
                Refer to Alternative
              </button>
            </div>
          </>
        )}

        {/* KFS Result after approval */}
        {showKfs && typeof showKfs === 'object' && (
          <div className="kfs-card">
            <div className="kfs-title">Loan Approved — Key Fact Statement</div>
            <div className="kfs-grid">
              <div className="kfs-item"><span className="kfs-label">Sanctioned Amount</span><span className="kfs-value">₹{showKfs.amountSanctioned?.toLocaleString('en-IN')}</span></div>
              <div className="kfs-item"><span className="kfs-label">Tenure</span><span className="kfs-value">{showKfs.tenureMonths} months</span></div>
              <div className="kfs-item"><span className="kfs-label">Interest Rate</span><span className="kfs-value">{showKfs.interestRatePA}% p.a.</span></div>
              <div className="kfs-item"><span className="kfs-label">EMI</span><span className="kfs-value">₹{showKfs.emi?.toLocaleString('en-IN')}</span></div>
              <div className="kfs-item"><span className="kfs-label">Total Repayment</span><span className="kfs-value">₹{showKfs.totalRepayment?.toLocaleString('en-IN')}</span></div>
              <div className="kfs-item"><span className="kfs-label">Total Interest</span><span className="kfs-value">₹{showKfs.totalInterest?.toLocaleString('en-IN')}</span></div>
              <div className="kfs-item"><span className="kfs-label">Cooling-Off</span><span className="kfs-value">{showKfs.coolingOffPeriod}</span></div>
              <div className="kfs-item"><span className="kfs-label">Grievance Officer</span><span className="kfs-value">{showKfs.grievanceOfficer}</span></div>
            </div>
          </div>
        )}
      </div>
      {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
    </div>
  );
}

export default function CustomerProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showBreakdown, setShowBreakdown] = useState(false);

  useEffect(() => { loadProfile(); }, [id]);

  async function loadProfile() {
    setLoading(true);
    try {
      const profile = await customersApi.profile(id);
      setData(profile);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }

  if (loading) return <div className="loading-overlay"><div className="spinner"></div></div>;
  if (!data) return <div className="empty-state"><div className="empty-state-title">Customer not found</div></div>;

  const { customer, score, analytics, loanHistory, pendingRequest, alerts } = data;
  const risk = score?.riskFlag || 'high';

  const chartData = [
    ...(analytics?.periods || []).map(p => ({
      period: p.period?.slice(0, 7),
      Income: p.income,
      Expense: p.expense,
      Net: p.netFlow,
    })),
    ...(analytics?.projection?.projected || []).map(p => ({
      period: p.period?.slice(0, 7) + ' (P)',
      'Proj. Income': p.income,
      'Proj. Expense': p.expense,
      'Proj. Net': p.netFlow,
    })),
  ];

  return (
    <div>
      <div className="section-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn btn-secondary btn-sm" onClick={() => navigate(-1)}>← Back</button>
          <h1 className="section-title">{customer.full_name}</h1>
          <span className={`risk-badge ${risk}`}>{risk}</span>
        </div>
      </div>

      {/* Identity & Details */}
      <div className="card" style={{ marginBottom: 'var(--space-md)' }}>
        <div className="card-header"><span className="card-title">Identity & Details</span></div>
        <div className="card-body">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
            <div><div className="stat-label">Entity Type</div><div style={{ fontWeight: 600 }}>{customer.entity_type?.toUpperCase()}</div></div>
            <div><div className="stat-label">Sector</div><div style={{ fontWeight: 600 }}>{(customer.sector || '').replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase())}</div></div>
            <div><div className="stat-label">Location</div><div style={{ fontWeight: 600 }}>{customer.location}</div></div>
            <div><div className="stat-label">Years Active</div><div style={{ fontWeight: 600 }}>{customer.years_active}</div></div>
            {(customer.entity_type === 'shg' || customer.entity_type === 'fpo') && (
              <div><div className="stat-label">Members</div><div style={{ fontWeight: 600 }}>{customer.member_count}</div></div>
            )}
            <div><div className="stat-label">Contact</div><div style={{ fontWeight: 600 }}>{customer.contact || '—'}</div></div>
            <div><div className="stat-label">KYC Status</div><div style={{ fontWeight: 600, color: customer.kyc_status === 'verified' ? 'var(--color-success)' : 'var(--color-warning)' }}>{customer.kyc_status?.toUpperCase()}</div></div>
            <div><div className="stat-label">Data Cadence</div><div style={{ fontWeight: 600 }}>{customer.data_cadence}</div></div>
          </div>
        </div>
      </div>

      {/* Cash Flow Analytics */}
      <div className="card" style={{ marginBottom: 'var(--space-md)' }}>
        <div className="card-header">
          <span className="card-title">Cash Flow Analytics</span>
          <button className="info-trigger" title="Actual income/expense trends with projected future periods (dashed lines)">i</button>
        </div>
        <div className="card-body">
          {chartData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-light)" />
                <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `₹${(v / 1000).toFixed(0)}K`} />
                <Tooltip formatter={v => `₹${v?.toLocaleString('en-IN')}`} />
                <Legend />
                <Area type="monotone" dataKey="Income" stroke="#1A6B8A" fill="#1A6B8A" fillOpacity={0.1} strokeWidth={2} />
                <Area type="monotone" dataKey="Expense" stroke="#D4A843" fill="#D4A843" fillOpacity={0.1} strokeWidth={2} />
                <Line type="monotone" dataKey="Net" stroke="#0B3D5B" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="Proj. Income" stroke="#1A6B8A" strokeWidth={2} strokeDasharray="6 3" dot={false} />
                <Line type="monotone" dataKey="Proj. Expense" stroke="#D4A843" strokeWidth={2} strokeDasharray="6 3" dot={false} />
                <Line type="monotone" dataKey="Proj. Net" stroke="#0B3D5B" strokeWidth={2} strokeDasharray="6 3" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty-state" style={{ padding: 24 }}><p className="text-sm text-muted">No transaction data</p></div>
          )}
        </div>
      </div>

      {/* Score & Risk */}
      <div className="card" style={{ marginBottom: 'var(--space-md)' }}>
        <div className="card-header">
          <span className="card-title">SPEAR Score & Risk Assessment</span>
          <button className="info-trigger" onClick={() => setShowBreakdown(!showBreakdown)}>i</button>
        </div>
        <div className="card-body">
          <div className="score-display">
            <div className={`score-circle ${risk}`}>
              <span>{score?.totalScore || 0}</span>
              <span className="score-label">/ 100</span>
            </div>
            <div>
              <div className={`risk-badge ${risk}`} style={{ fontSize: 'var(--font-size-sm)' }}>
                {risk === 'low' ? 'Low Risk' : risk === 'medium' ? 'Medium Risk' : 'High Risk'}
              </div>
              <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-muted)', marginTop: 8 }}>
                Last calculated: {score?.calculatedAt ? new Date(score.calculatedAt).toLocaleString() : '—'}
              </p>
            </div>
          </div>
          {showBreakdown && <div style={{ marginTop: 16 }}><ScoreBreakdown breakdown={score?.breakdown} /></div>}
        </div>
      </div>

      {/* Loan History */}
      <div className="card" style={{ marginBottom: 'var(--space-md)' }}>
        <div className="card-header"><span className="card-title">Loan History</span></div>
        <div className="card-body">
          {loanHistory?.length > 0 ? (
            <table className="data-table">
              <thead><tr><th>Amount</th><th>Tenure</th><th>Rate</th><th>Disbursed</th><th>Status</th><th>Outstanding</th><th>Decision</th><th>Officer</th></tr></thead>
              <tbody>
                {loanHistory.map((h, i) => (
                  <tr key={i}>
                    <td style={{ fontWeight: 600 }}>₹{h.amount_sanctioned?.toLocaleString('en-IN') || '—'}</td>
                    <td>{h.tenure_months}m</td>
                    <td>{h.interest_rate}%</td>
                    <td>{h.disbursal_date || '—'}</td>
                    <td><span style={{ fontWeight: 600, color: h.repayment_status === 'on_time' || h.repayment_status === 'closed' ? 'var(--color-success)' : h.repayment_status === 'delayed' ? 'var(--color-warning)' : 'var(--color-error)' }}>{h.repayment_status}</span></td>
                    <td>₹{h.outstanding?.toLocaleString('en-IN') || '0'}</td>
                    <td><span className={`risk-badge ${h.decision_type === 'approved' ? 'low' : h.decision_type === 'conditional' ? 'medium' : 'high'}`}>{h.decision_type}</span></td>
                    <td className="text-sm text-muted">{h.decision_by_name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-sm text-muted" style={{ padding: 16 }}>No loan history for this customer.</p>
          )}
        </div>
      </div>

      {/* Loan Decision Panel — only if pending request */}
      {pendingRequest && (
        <LoanDecisionPanel request={pendingRequest} customer={customer} score={score} onDecision={loadProfile} />
      )}
    </div>
  );
}
