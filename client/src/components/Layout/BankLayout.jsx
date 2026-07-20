import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { DashboardIcon, CustomersIcon, ProfileIcon, LogoutIcon } from '../Icons';

export default function BankLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="app-layout">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-logo">S</div>
          <div>
            <div className="sidebar-title">SPEAR Platform</div>
            <div className="sidebar-subtitle">Bank Employee Portal</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section-label">Main</div>
          <NavLink to="/bank/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
            <DashboardIcon className="nav-icon" /> Dashboard
          </NavLink>
          <NavLink to="/bank/customers" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
            <CustomersIcon className="nav-icon" /> Customers
          </NavLink>

          <div className="sidebar-section-label" style={{ marginTop: '16px' }}>Account</div>
          <NavLink to="/bank/profile" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
            <ProfileIcon className="nav-icon" /> My Profile
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <button className="nav-link" onClick={handleLogout} style={{ width: '100%' }}>
            <LogoutIcon className="nav-icon" /> Logout
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu-btn" onClick={() => setSidebarOpen(!sidebarOpen)}>☰</button>
            <span className="topbar-title">Bank Employee Portal</span>
          </div>
          <div className="topbar-right">
            <span style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-secondary)' }}>
              {user?.full_name || user?.fullName}
            </span>
          </div>
        </header>
        <div className="page-content">
          <Outlet />
        </div>
      </main>

      {sidebarOpen && <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.3)', zIndex: 99 }} onClick={() => setSidebarOpen(false)} />}
    </div>
  );
}
