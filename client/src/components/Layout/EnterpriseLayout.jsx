import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { DashboardIcon, DataEntryIcon, LoanMenuIcon, LoanHistoryIcon, ChatbotIcon, ProfileIcon, LogoutIcon } from '../Icons';

export default function EnterpriseLayout() {
  const { user, logout } = useAuth();
  const { lang, t, switchLanguage } = useLanguage();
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
            <div className="sidebar-subtitle">{t('common.appTagline')}</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section-label">{lang === 'ta' ? 'முதன்மை' : 'Main'}</div>
          <NavLink to="/enterprise/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
            <DashboardIcon className="nav-icon" /> {t('nav.dashboard')}
          </NavLink>
          <NavLink to="/enterprise/data-entry" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
            <DataEntryIcon className="nav-icon" /> {t('nav.dataEntry')}
          </NavLink>
          <NavLink to="/enterprise/loans" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
            <LoanMenuIcon className="nav-icon" /> {t('nav.loanMenu')}
          </NavLink>
          <NavLink to="/enterprise/loan-history" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
            <LoanHistoryIcon className="nav-icon" /> {t('nav.loanHistory')}
          </NavLink>
          <NavLink to="/enterprise/chatbot" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
            <ChatbotIcon className="nav-icon" /> {t('nav.chatbot')}
          </NavLink>

          <div className="sidebar-section-label" style={{ marginTop: '16px' }}>{lang === 'ta' ? 'கணக்கு' : 'Account'}</div>
          <NavLink to="/enterprise/profile" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setSidebarOpen(false)}>
            <ProfileIcon className="nav-icon" /> {t('nav.profile')}
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <button className="nav-link" onClick={handleLogout} style={{ width: '100%' }}>
            <LogoutIcon className="nav-icon" /> {t('nav.logout')}
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu-btn" onClick={() => setSidebarOpen(!sidebarOpen)}>☰</button>
            <span className="topbar-title">{t('enterprise.welcomeBack')}, {user?.full_name || user?.fullName}</span>
          </div>
          <div className="topbar-right">
            <div className="lang-toggle">
              <button className={lang === 'en' ? 'active' : ''} onClick={() => switchLanguage('en')}>EN</button>
              <button className={lang === 'ta' ? 'active' : ''} onClick={() => switchLanguage('ta')}>தமிழ்</button>
            </div>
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
