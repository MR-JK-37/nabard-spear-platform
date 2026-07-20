import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { customersApi } from '../../services/api';

export default function Customers() {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ riskFlag: '', entityType: '', sector: '', loanStatus: '' });

  useEffect(() => {
    loadCustomers();
  }, [filters]);

  async function loadCustomers() {
    setLoading(true);
    try {
      const params = {};
      if (filters.entityType) params.entityType = filters.entityType;
      if (filters.sector) params.sector = filters.sector;
      if (filters.riskFlag) params.riskFlag = filters.riskFlag;
      if (filters.loanStatus) params.loanStatus = filters.loanStatus;
      const data = await customersApi.list(params);
      setCustomers(data.customers || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  const sectors = ['agriculture', 'dairy', 'poultry', 'retail', 'handicraft', 'handloom', 'food-processing', 'services', 'transport', 'agri-allied', 'fisheries'];

  return (
    <div>
      <div className="section-header">
        <h1 className="section-title">Customers</h1>
        <span className="text-sm text-muted">{customers.length} total</span>
      </div>

      {/* Filter Chips */}
      <div className="filter-bar">
        <span className="text-sm font-bold" style={{ marginRight: 8 }}>Risk:</span>
        {['', 'low', 'medium', 'high'].map(f => (
          <button key={f} className={`filter-chip ${filters.riskFlag === f ? 'active' : ''}`}
            onClick={() => setFilters(p => ({ ...p, riskFlag: f }))}>
            {f === '' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
        <span style={{ width: 1, height: 24, background: 'var(--color-border)', margin: '0 8px' }} />
        <span className="text-sm font-bold" style={{ marginRight: 8 }}>Type:</span>
        {['', 'individual', 'shg', 'fpo'].map(f => (
          <button key={f} className={`filter-chip ${filters.entityType === f ? 'active' : ''}`}
            onClick={() => setFilters(p => ({ ...p, entityType: f }))}>
            {f === '' ? 'All' : f.toUpperCase()}
          </button>
        ))}
      </div>

      <div className="filter-bar" style={{ marginTop: -8 }}>
        <span className="text-sm font-bold" style={{ marginRight: 8 }}>Sector:</span>
        <select className="form-select" style={{ width: 'auto', padding: '4px 32px 4px 12px', fontSize: 'var(--font-size-sm)' }}
          value={filters.sector} onChange={e => setFilters(p => ({ ...p, sector: e.target.value }))}>
          <option value="">All Sectors</option>
          {sectors.map(s => <option key={s} value={s}>{s.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase())}</option>)}
        </select>
        <span style={{ width: 1, height: 24, background: 'var(--color-border)', margin: '0 8px' }} />
        <span className="text-sm font-bold" style={{ marginRight: 8 }}>Loan:</span>
        {[
          { value: '', label: 'All' },
          { value: 'has_active', label: 'Active Loan' },
          { value: 'applied', label: 'Applied' },
          { value: 'no_loan', label: 'No Loan' },
        ].map(f => (
          <button key={f.value} className={`filter-chip ${filters.loanStatus === f.value ? 'active' : ''}`}
            onClick={() => setFilters(p => ({ ...p, loanStatus: f.value }))}>
            {f.label}
          </button>
        ))}
      </div>

      {/* Customer List */}
      <div className="card">
        <div className="card-body" style={{ padding: 0 }}>
          {loading ? (
            <div className="loading-overlay"><div className="spinner"></div></div>
          ) : customers.length > 0 ? (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Entity Type</th>
                  <th>Sector</th>
                  <th>Location</th>
                  <th>SPEAR Score</th>
                  <th>Risk</th>
                  <th>Loans</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {customers.map(c => (
                  <tr key={c.id} className="clickable" onClick={() => navigate(`/bank/customers/${c.id}`)}>
                    <td style={{ fontWeight: 600 }}>{c.full_name}</td>
                    <td>
                      <span style={{ fontSize: 'var(--font-size-xs)', background: 'var(--color-bg)', padding: '2px 8px', borderRadius: 'var(--radius-full)', fontWeight: 600 }}>
                        {(c.entity_type || 'individual').toUpperCase()}
                      </span>
                    </td>
                    <td className="text-sm">{(c.sector || '').replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase())}</td>
                    <td className="text-sm text-muted">{c.location}</td>
                    <td style={{ fontWeight: 700 }}>{c.latest_score ?? '—'}</td>
                    <td>
                      <span className={`risk-badge ${c.latest_risk_flag || 'high'}`}>
                        {c.latest_risk_flag || 'N/A'}
                      </span>
                    </td>
                    <td className="text-sm">
                      {c.pending_requests > 0 && <span style={{ color: 'var(--color-secondary-dark)', fontWeight: 600 }}>Pending</span>}
                      {c.active_loans > 0 && <span style={{ color: 'var(--color-primary-light)', fontWeight: 600, marginLeft: c.pending_requests > 0 ? 8 : 0 }}>Active: {c.active_loans}</span>}
                      {c.pending_requests === 0 && c.active_loans === 0 && <span className="text-muted">None</span>}
                    </td>
                    <td className="text-sm text-muted">{c.updated_at ? new Date(c.updated_at).toLocaleDateString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="empty-state">
              <div className="empty-state-title">No customers found</div>
              <p className="text-sm text-muted">Adjust filters to see customers.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
