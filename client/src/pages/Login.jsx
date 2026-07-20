import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';

export default function Login() {
  const { login, register } = useAuth();
  const { t } = useLanguage();
  const [isRegister, setIsRegister] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Login form
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  // Register form additional fields
  const [fullName, setFullName] = useState('');
  const [entityType, setEntityType] = useState('individual');
  const [sector, setSector] = useState('');
  const [location, setLocation] = useState('');
  const [yearsActive, setYearsActive] = useState('');
  const [memberCount, setMemberCount] = useState('1');
  const [contact, setContact] = useState('');
  const [dataCadence, setDataCadence] = useState('monthly');

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(username, password);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await register({
        username, password, fullName, entityType, sector, location,
        yearsActive: parseFloat(yearsActive) || 0,
        memberCount: parseInt(memberCount) || 1,
        contact, dataCadence,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-logo">
          <div className="login-logo-icon">S</div>
          <h1>SPEAR</h1>
          <p>Cash Flow Intelligence Platform</p>
        </div>

        {error && (
          <div style={{ background: 'var(--color-risk-high-bg)', color: 'var(--color-risk-high)', padding: '10px 14px', borderRadius: 'var(--radius-md)', marginBottom: '16px', fontSize: 'var(--font-size-sm)', fontWeight: 500 }}>
            {error}
          </div>
        )}

        {!isRegister ? (
          <form onSubmit={handleLogin}>
            <div className="form-group">
              <label className="form-label">{t('common.username')}</label>
              <input className="form-input" type="text" value={username} onChange={e => setUsername(e.target.value)} placeholder="Enter username" required autoFocus />
            </div>
            <div className="form-group">
              <label className="form-label">{t('common.password')}</label>
              <input className="form-input" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter password" required />
            </div>
            <button className="btn btn-primary w-full btn-lg" type="submit" disabled={loading}>
              {loading ? t('common.loading') : t('common.login')}
            </button>
            <p style={{ textAlign: 'center', marginTop: '16px', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
              New enterprise user?{' '}
              <a href="#" onClick={e => { e.preventDefault(); setIsRegister(true); setError(''); }} style={{ fontWeight: 600 }}>
                Register here
              </a>
            </p>
          </form>
        ) : (
          <form onSubmit={handleRegister}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">{t('common.username')}</label>
                <input className="form-input" type="text" value={username} onChange={e => setUsername(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">{t('common.password')}</label>
                <input className="form-input" type="password" value={password} onChange={e => setPassword(e.target.value)} required />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input className="form-input" type="text" value={fullName} onChange={e => setFullName(e.target.value)} required />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Entity Type</label>
                <select className="form-select" value={entityType} onChange={e => setEntityType(e.target.value)}>
                  <option value="individual">Individual</option>
                  <option value="shg">Self-Help Group (SHG)</option>
                  <option value="fpo">Farmer Producer Org (FPO)</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Business Sector</label>
                <select className="form-select" value={sector} onChange={e => setSector(e.target.value)}>
                  <option value="">Select sector</option>
                  <option value="agriculture">Agriculture</option>
                  <option value="dairy">Dairy</option>
                  <option value="poultry">Poultry</option>
                  <option value="retail">Retail / Shop</option>
                  <option value="handicraft">Handicraft</option>
                  <option value="handloom">Handloom</option>
                  <option value="food-processing">Food Processing</option>
                  <option value="services">Services</option>
                  <option value="transport">Transport</option>
                  <option value="agri-allied">Agri-Allied</option>
                  <option value="fisheries">Fisheries</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Location</label>
                <input className="form-input" type="text" value={location} onChange={e => setLocation(e.target.value)} placeholder="Village, District, State" />
              </div>
              <div className="form-group">
                <label className="form-label">Years in Business</label>
                <input className="form-input" type="number" step="0.5" min="0" value={yearsActive} onChange={e => setYearsActive(e.target.value)} />
              </div>
            </div>
            {(entityType === 'shg' || entityType === 'fpo') && (
              <div className="form-group">
                <label className="form-label">Number of Members</label>
                <input className="form-input" type="number" min="2" value={memberCount} onChange={e => setMemberCount(e.target.value)} />
              </div>
            )}
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Contact Number</label>
                <input className="form-input" type="tel" value={contact} onChange={e => setContact(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Update Frequency</label>
                <select className="form-select" value={dataCadence} onChange={e => setDataCadence(e.target.value)}>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
            </div>
            <button className="btn btn-primary w-full btn-lg" type="submit" disabled={loading}>
              {loading ? t('common.loading') : t('common.register')}
            </button>
            <p style={{ textAlign: 'center', marginTop: '16px', fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
              Already have an account?{' '}
              <a href="#" onClick={e => { e.preventDefault(); setIsRegister(false); setError(''); }} style={{ fontWeight: 600 }}>
                Login here
              </a>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
