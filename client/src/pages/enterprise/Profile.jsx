import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';

export default function EnterpriseProfile() {
  const { user } = useAuth();
  const { t } = useLanguage();

  if (!user) return null;

  const fields = [
    { label: 'Full Name', value: user.full_name || user.fullName },
    { label: 'Entity Type', value: (user.entity_type || user.entityType || 'individual').toUpperCase() },
    { label: 'Sector', value: user.sector || '—' },
    { label: 'Location', value: user.location || '—' },
    { label: 'Years Active', value: user.years_active || user.yearsActive || '—' },
    { label: 'Members', value: (user.entity_type === 'shg' || user.entity_type === 'fpo') ? user.member_count : 'N/A (Individual)' },
    { label: 'Contact', value: user.contact || '—' },
    { label: 'KYC Status', value: (user.kyc_status || 'pending').toUpperCase() },
    { label: 'Data Update Cadence', value: (user.data_cadence || 'monthly').charAt(0).toUpperCase() + (user.data_cadence || 'monthly').slice(1) },
    { label: 'Bank Account', value: user.bank_account || '—' },
    { label: 'Account Created', value: user.created_at ? new Date(user.created_at).toLocaleDateString() : '—' },
  ];

  return (
    <div>
      <div className="section-header"><h1 className="section-title">{t('nav.profile')}</h1></div>
      <div className="card">
        <div className="card-body">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-lg)' }}>
            {fields.map((f, i) => (
              <div key={i}>
                <div className="stat-label">{f.label}</div>
                <div style={{ fontSize: 'var(--font-size-md)', fontWeight: 600, marginTop: 4 }}>{f.value}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
