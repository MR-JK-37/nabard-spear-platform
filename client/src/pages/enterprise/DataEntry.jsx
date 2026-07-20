import { useState } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import { transactionsApi } from '../../services/api';

export default function DataEntry() {
  const { t } = useLanguage();
  const [type, setType] = useState('income');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [source, setSource] = useState('');
  const [note, setNote] = useState('');
  const [periodDate, setPeriodDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [updatedScore, setUpdatedScore] = useState(null);

  const expenseCategories = [
    { value: 'raw-material', label: 'Raw Material' },
    { value: 'labor', label: 'Labor / Wages' },
    { value: 'transport', label: 'Transport' },
    { value: 'rent', label: 'Rent' },
    { value: 'utilities', label: 'Utilities' },
    { value: 'equipment', label: 'Equipment' },
    { value: 'marketing', label: 'Marketing' },
    { value: 'other', label: 'Other' },
  ];

  const incomeCategories = [
    { value: 'sales', label: 'Product Sales' },
    { value: 'services', label: 'Service Revenue' },
    { value: 'commission', label: 'Commission' },
    { value: 'subsidy', label: 'Government Subsidy' },
    { value: 'other', label: 'Other Income' },
  ];

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      const result = await transactionsApi.create({
        type,
        amount: parseFloat(amount),
        category,
        sourceDescription: source,
        note,
        periodDate,
      });
      setUpdatedScore(result.score);
      setToast({ type: 'success', message: `${type === 'income' ? 'Income' : 'Expense'} of ₹${parseFloat(amount).toLocaleString('en-IN')} recorded. Score updated: ${result.score?.totalScore || 'N/A'}` });
      // Reset form
      setAmount('');
      setCategory('');
      setSource('');
      setNote('');
      setTimeout(() => setToast(null), 5000);
    } catch (err) {
      setToast({ type: 'error', message: err.message });
      setTimeout(() => setToast(null), 5000);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="section-header">
        <h1 className="section-title">{t('nav.dataEntry')}</h1>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 'var(--space-xl)' }}>
        {/* Entry Form */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">{type === 'income' ? t('enterprise.addIncome') : t('enterprise.addExpense')}</span>
          </div>
          <div className="card-body">
            {/* Type Toggle */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 'var(--space-lg)' }}>
              <button className={`btn ${type === 'income' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setType('income')} type="button">
                {t('enterprise.addIncome')}
              </button>
              <button className={`btn ${type === 'expense' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setType('expense')} type="button">
                {t('enterprise.addExpense')}
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">
                    {type === 'income' ? t('enterprise.incomeAmount') : t('enterprise.expenseAmount')}
                  </label>
                  <input className="form-input" type="number" min="0" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} placeholder="Enter amount" required />
                </div>
                <div className="form-group">
                  <label className="form-label">{t('enterprise.periodDate')}</label>
                  <input className="form-input" type="date" value={periodDate} onChange={e => setPeriodDate(e.target.value)} required />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">{t('enterprise.category')}</label>
                  <select className="form-select" value={category} onChange={e => setCategory(e.target.value)}>
                    <option value="">Select category</option>
                    {(type === 'income' ? incomeCategories : expenseCategories).map(c => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">{t('enterprise.source')}</label>
                  <input className="form-input" type="text" value={source} onChange={e => setSource(e.target.value)} placeholder="Brief description" />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">{t('enterprise.note')}</label>
                <textarea className="form-textarea" value={note} onChange={e => setNote(e.target.value)} placeholder="Optional business note" rows={2} />
              </div>

              <button className="btn btn-primary btn-lg" type="submit" disabled={loading} style={{ width: '100%' }}>
                {loading ? t('common.loading') : t('common.submit')}
              </button>
            </form>
          </div>
        </div>

        {/* Score Update Panel */}
        <div>
          {updatedScore && (
            <div className="card" style={{ marginBottom: 'var(--space-md)' }}>
              <div className="card-header">
                <span className="card-title">Score Updated</span>
                <button className="info-trigger" title="Score recalculated with your latest entry">i</button>
              </div>
              <div className="card-body" style={{ textAlign: 'center' }}>
                <div className={`score-circle ${updatedScore.riskFlag}`} style={{ margin: '0 auto 12px' }}>
                  <span>{updatedScore.totalScore}</span>
                  <span className="score-label">/ 100</span>
                </div>
                <div className={`risk-badge ${updatedScore.riskFlag}`}>
                  {updatedScore.riskFlag === 'low' ? 'Low Risk' : updatedScore.riskFlag === 'medium' ? 'Medium Risk' : 'High Risk'}
                </div>
              </div>
            </div>
          )}

          <div className="card">
            <div className="card-body">
              <h3 style={{ fontSize: 'var(--font-size-sm)', fontWeight: 700, marginBottom: 12 }}>Tips for Data Entry</h3>
              <ul style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)', lineHeight: 2, paddingLeft: 16 }}>
                <li>Log entries for each period consistently</li>
                <li>Use categories to track expense patterns</li>
                <li>Add notes for unusual amounts</li>
                <li>Your score updates instantly after each entry</li>
                <li>More history = more accurate score</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
    </div>
  );
}
