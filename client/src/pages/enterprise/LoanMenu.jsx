import { useState, useEffect } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { loansApi } from '../../services/api';

export default function LoanMenu() {
  const { t } = useLanguage();
  const [eligibility, setEligibility] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [toast, setToast] = useState(null);

  // Form state
  const [amount, setAmount] = useState('');
  const [purpose, setPurpose] = useState('');
  const [tenure, setTenure] = useState('12');
  const [guarantorName, setGuarantorName] = useState('');
  const [guarantorContact, setGuarantorContact] = useState('');
  const [collateralNotes, setCollateralNotes] = useState('');
  const [consent, setConsent] = useState(false);
  const [selectedReferral, setSelectedReferral] = useState('');

  useEffect(() => {
    loansApi.eligibility().then(setEligibility).catch(console.error).finally(() => setLoading(false));
  }, []);

  async function handleApply(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      await loansApi.apply({ amount: parseFloat(amount), purpose, tenureMonths: parseInt(tenure), guarantorName, guarantorContact, collateralNotes, consentGiven: consent });
      setSubmitted(true);
      setToast({ type: 'success', message: t('enterprise.submitted') });
    } catch (err) {
      setToast({ type: 'error', message: err.message });
    } finally {
      setSubmitting(false);
      setTimeout(() => setToast(null), 5000);
    }
  }

  if (loading) return <div className="loading-overlay"><div className="spinner"></div></div>;

  const risk = eligibility?.riskFlag || 'high';
  const score = eligibility?.score || 0;

  if (eligibility?.hasPendingRequest) {
    return (
      <div>
        <div className="section-header"><h1 className="section-title">{t('nav.loanMenu')}</h1></div>
        <div className="card"><div className="card-body" style={{ textAlign: 'center', padding: 48 }}>
          <h2 style={{ marginBottom: 8 }}>Pending Application</h2>
          <p className="text-sm text-muted">You already have a pending loan request (₹{eligibility.pendingRequest?.amount?.toLocaleString('en-IN')}). Please wait for a decision before applying again.</p>
        </div></div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div>
        <div className="section-header"><h1 className="section-title">{t('nav.loanMenu')}</h1></div>
        <div className="card"><div className="card-body" style={{ textAlign: 'center', padding: 48 }}>
          <h2 style={{ marginBottom: 8 }}>{t('enterprise.submitted')}</h2>
          <p className="text-sm text-muted">Your loan application has been submitted for review. You'll be notified when a decision is made.</p>
        </div></div>
      </div>
    );
  }

  // High risk recommendation cards
  const referralOptions = [
    { id: 'shg_jlg', icon: '', title: 'SHG / Joint Liability Group Lending', desc: 'Apply through a Self-Help Group or JLG for better terms and group accountability.' },
    { id: 'nabard', icon: '', title: 'NABARD-Refinanced Scheme', desc: 'Access credit through a NABARD-refinanced microfinance institution route.' },
    { id: 'counseling', icon: '', title: 'Financial Literacy & Counseling', desc: 'Attend a financial literacy workshop to improve creditworthiness before reapplying.' },
    { id: 'starter', icon: '', title: 'Starter Loan (Pilot Amount)', desc: 'Request a much smaller starter loan to build repayment history first.' },
  ];

  return (
    <div>
      <div className="section-header"><h1 className="section-title">{t('nav.loanMenu')}</h1></div>

      {/* Eligibility Status */}
      <div className="card" style={{ marginBottom: 'var(--space-xl)' }}>
        <div className="card-header">
          <span className="card-title">{t('enterprise.loanEligibility')}</span>
          <button className="info-trigger" title="Based on your SPEAR Score">i</button>
        </div>
        <div className="card-body">
          <div className="score-display">
            <div className={`score-circle ${risk}`}>
              <span>{score}</span>
              <span className="score-label">/ 100</span>
            </div>
            <div>
              <div className={`risk-badge ${risk}`}>
                {risk === 'low' ? t('common.low') : risk === 'medium' ? t('common.medium') : t('common.high')}
              </div>
              <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', marginTop: 8 }}>
                {risk === 'low' && 'You are eligible for a standard loan with streamlined formalities.'}
                {risk === 'medium' && 'You may qualify for a loan with additional formalities required.'}
                {risk === 'high' && 'Standard loan not available. See supportive alternatives below.'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Application Form — adapts by risk tier */}
      {(risk === 'low' || risk === 'medium') && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">{t('enterprise.applyLoan')}</span>
          </div>
          <div className="card-body">
            <form onSubmit={handleApply}>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">{t('enterprise.loanAmount')}</label>
                  <input className="form-input" type="number" min="1000" value={amount} onChange={e => setAmount(e.target.value)} placeholder="e.g. 50000" required />
                </div>
                <div className="form-group">
                  <label className="form-label">{t('enterprise.loanTenure')}</label>
                  <select className="form-select" value={tenure} onChange={e => setTenure(e.target.value)}>
                    <option value="3">3 months</option>
                    <option value="6">6 months</option>
                    <option value="12">12 months</option>
                    <option value="18">18 months</option>
                    <option value="24">24 months</option>
                    <option value="36">36 months</option>
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">{t('enterprise.loanPurpose')}</label>
                <input className="form-input" type="text" value={purpose} onChange={e => setPurpose(e.target.value)} placeholder="e.g. Purchase raw materials, expand dairy farm" required />
              </div>

              {/* Medium risk: additional fields */}
              {risk === 'medium' && (
                <>
                  <div style={{ background: 'var(--color-risk-medium-bg)', padding: 12, borderRadius: 'var(--radius-md)', marginBottom: 16, fontSize: 'var(--font-size-sm)' }}>
                    Additional formalities required for conditional approval.
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">Guarantor Name</label>
                      <input className="form-input" type="text" value={guarantorName} onChange={e => setGuarantorName(e.target.value)} placeholder="Co-guarantor or SHG member" />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Guarantor Contact</label>
                      <input className="form-input" type="tel" value={guarantorContact} onChange={e => setGuarantorContact(e.target.value)} placeholder="Phone number" />
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Collateral / Documentation Notes</label>
                    <textarea className="form-textarea" value={collateralNotes} onChange={e => setCollateralNotes(e.target.value)} placeholder="Any collateral-lite documentation" rows={2} />
                  </div>
                </>
              )}

              <div className="form-group">
                <label className="form-checkbox">
                  <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} required />
                  <span style={{ fontSize: 'var(--font-size-sm)' }}>{t('enterprise.consent')}</span>
                </label>
              </div>

              <button className="btn btn-primary btn-lg w-full" type="submit" disabled={submitting || !consent}>
                {submitting ? t('common.loading') : t('enterprise.applyLoan')}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* High risk: supportive alternatives */}
      {risk === 'high' && (
        <div className="card">
          <div className="card-header">
            <span className="card-title">{t('bank.supportiveAlternatives')}</span>
          </div>
          <div className="card-body">
            <p style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', marginBottom: 16 }}>
              Based on your current score, a standard loan is not available. However, these alternative pathways can help you access credit:
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              {referralOptions.map(opt => (
                <div key={opt.id} className={`decision-card ${selectedReferral === opt.id ? 'selected' : ''}`} onClick={() => setSelectedReferral(opt.id)}>
                  <div className="decision-card-title">{opt.title}</div>
                  <div className="decision-card-desc">{opt.desc}</div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 16 }}>
              <button className="btn btn-secondary" onClick={async () => {
                try {
                  await loansApi.apply({ amount: 5000, purpose: `Referral request: ${selectedReferral || 'manual review'}`, tenureMonths: 6, consentGiven: true });
                  setSubmitted(true);
                } catch (err) { setToast({ type: 'error', message: err.message }); }
              }}>
                Submit for Manual Review
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
    </div>
  );
}
