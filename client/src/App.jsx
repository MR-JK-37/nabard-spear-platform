import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { LanguageProvider } from './contexts/LanguageContext';
import Login from './pages/Login';
import BankLayout from './components/Layout/BankLayout';
import EnterpriseLayout from './components/Layout/EnterpriseLayout';
import BankDashboard from './pages/bank/Dashboard';
import Customers from './pages/bank/Customers';
import CustomerProfile from './pages/bank/CustomerProfile';
import EmployeeProfile from './pages/bank/EmployeeProfile';
import EnterpriseDashboard from './pages/enterprise/Dashboard';
import DataEntry from './pages/enterprise/DataEntry';
import LoanMenu from './pages/enterprise/LoanMenu';
import LoanHistory from './pages/enterprise/LoanHistory';
import Chatbot from './pages/enterprise/Chatbot';
import EnterpriseProfile from './pages/enterprise/Profile';
import './index.css';

function ProtectedRoute({ children, allowedRole }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-overlay"><div className="spinner"></div></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRole && user.role !== allowedRole) {
    return <Navigate to={user.role === 'bank_employee' ? '/bank/dashboard' : '/enterprise/dashboard'} replace />;
  }
  return children;
}

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) return <div className="loading-overlay"><div className="spinner"></div></div>;

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={user.role === 'bank_employee' ? '/bank/dashboard' : '/enterprise/dashboard'} replace /> : <Login />} />

      {/* Bank Employee Portal */}
      <Route path="/bank" element={<ProtectedRoute allowedRole="bank_employee"><BankLayout /></ProtectedRoute>}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<BankDashboard />} />
        <Route path="customers" element={<Customers />} />
        <Route path="customers/:id" element={<CustomerProfile />} />
        <Route path="profile" element={<EmployeeProfile />} />
      </Route>

      {/* Enterprise User Portal */}
      <Route path="/enterprise" element={<ProtectedRoute allowedRole="enterprise_user"><EnterpriseLayout /></ProtectedRoute>}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<EnterpriseDashboard />} />
        <Route path="data-entry" element={<DataEntry />} />
        <Route path="loans" element={<LoanMenu />} />
        <Route path="loan-history" element={<LoanHistory />} />
        <Route path="chatbot" element={<Chatbot />} />
        <Route path="profile" element={<EnterpriseProfile />} />
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <LanguageProvider>
          <AppRoutes />
        </LanguageProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
