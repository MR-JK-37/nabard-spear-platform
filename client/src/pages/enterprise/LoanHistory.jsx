import { useState, useEffect } from 'react';
import { loansApi } from '../../services/api';
import { useLanguage } from '../../contexts/LanguageContext';

export default function LoanHistory() {
  const { t } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loansApi.history().then(setData).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading-overlay"><div className="spinner"></div></div>;

  const statusColors = { on_time: 'var(--color-risk-low)', delayed: 'var(--color-risk-medium)', defaulted: 'var(--color-risk-high)', closed: 'var(--color-text-muted)', pending: 'var(--color-info)' };
  const statusLabels = { on_time: 'On Time', delayed: 'Delayed', defaulted: 'Defaulted', closed: 'Closed', pending: 'Pending' };

  return (
    <div>
      <div className="section-header"><h1 className="section-title">{t('nav.loanHistory')}</h1></div>

      {data?.pendingRequest && (
        <div className="card" style={{ marginBottom: 'var(--space-md)', borderLeft: '4px solid var(--color-info)' }}>
          <div className="card-body" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <span style={{ fontWeight: 700 }}>Pending Application</span>
              <span className="text-sm text-muted" style={{ marginLeft: 8 }}>₹{data.pendingRequest.amount?.toLocaleString('en-IN')} — {data.pendingRequest.purpose}</span>
            </div>
            <span className="risk-badge medium">Awaiting Decision</span>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-body">
          {data?.history?.length > 0 ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Amount</th>
                  <th>Tenure</th>
                  <th>Interest Rate</th>
                  <th>Disbursal Date</th>
                  <th>Repayment Status</th>
                  <th>Outstanding</th>
                  <th>Decision</th>
                  <th>Officer</th>
                </tr>
              </thead>
              <tbody>
                {data.history.map((h, i) => (
                  <tr key={i}>
                    <td style={{ fontWeight: 600 }}>₹{h.amount_sanctioned?.toLocaleString('en-IN') || '—'}</td>
                    <td>{h.tenure_months ? `${h.tenure_months} months` : '—'}</td>
                    <td>{h.interest_rate ? `${h.interest_rate}% p.a.` : '—'}</td>
                    <td>{h.disbursal_date || '—'}</td>
                    <td>
                      <span style={{ color: statusColors[h.repayment_status] || 'inherit', fontWeight: 600 }}>
                        {statusLabels[h.repayment_status] || h.repayment_status}
                      </span>
                    </td>
                    <td>₹{h.outstanding?.toLocaleString('en-IN') || '0'}</td>
                    <td>
                      <span className={`risk-badge ${h.decision_type === 'approved' ? 'low' : h.decision_type === 'conditional' ? 'medium' : 'high'}`}>
                        {h.decision_type || '—'}
                      </span>
                    </td>
                    <td className="text-sm text-muted">{h.decision_by_name || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="empty-state">
              <div className="empty-state-title">No Loan History</div>
              <p className="text-sm text-muted">Your loan history will appear here once you have applied for and received loans.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
