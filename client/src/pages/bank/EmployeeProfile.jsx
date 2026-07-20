import { useAuth } from '../../contexts/AuthContext';

export default function EmployeeProfile() {
  const { user } = useAuth();
  if (!user) return null;

  const fields = [
    { label: 'Full Name', value: user.full_name || user.fullName },
    { label: 'Employee ID', value: user.employee_id || '—' },
    { label: 'Branch', value: user.branch || '—' },
    { label: 'Designation', value: user.designation || '—' },
    { label: 'Contact', value: user.contact || '—' },
    { label: 'Last Login', value: user.updated_at ? new Date(user.updated_at).toLocaleString() : '—' },
    { label: 'Account Created', value: user.created_at ? new Date(user.created_at).toLocaleDateString() : '—' },
  ];

  return (
    <div>
      <div className="section-header"><h1 className="section-title">My Profile</h1></div>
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
