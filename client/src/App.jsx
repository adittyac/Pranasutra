import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Layout from './components/Layout.jsx';
import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import ChangePassword from './pages/ChangePassword.jsx';
import PatientDash from './pages/PatientDash.jsx';
import DoctorDash from './pages/DoctorDash.jsx';
import AdminDash from './pages/AdminDash.jsx';
import Legal from './pages/Legal.jsx';
import Meaning from './pages/Meaning.jsx';
import MfaSetup from './pages/MfaSetup.jsx';
import Security from './pages/Security.jsx';
import DoctorApply from './pages/DoctorApply.jsx';
import DoctorSetup from './pages/DoctorSetup.jsx';

// Route guards are for UX only. The server enforces every permission.
function Guard({ role, children }) {
  const { user, ready } = useAuth();
  if (!ready) return <div className="center">Loading…</div>;
  if (!user) return <Navigate to={`/login/${role}`} replace />;
  if (user.mustChangePassword) return <Navigate to="/change-password" replace />;
  if ((user.role === 'doctor' || user.role === 'admin') && !user.mfaEnabled) return <Navigate to="/mfa-setup" replace />;
  if (user.role !== role) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/meaning" element={<Meaning />} />
        <Route path="/login" element={<Navigate to="/login/patient" replace />} />
        <Route path="/login/:role" element={<Login />} />
        <Route path="/patient/login" element={<Login forcedRole="patient" />} />
        <Route path="/doctor/login" element={<Login forcedRole="doctor" />} />
        <Route path="/doctor/apply" element={<DoctorApply />} />
        <Route path="/doctor/setup" element={<DoctorSetup />} />
        <Route path="/admin/login" element={<Login forcedRole="admin" />} />
        <Route path="/register" element={<Register />} />
        <Route path="/change-password" element={<ChangePassword />} />
        <Route path="/mfa-setup" element={<MfaSetup />} />
        <Route path="/security" element={<Security />} />
        <Route path="/privacy" element={<Legal kind="privacy" />} />
        <Route path="/terms" element={<Legal kind="terms" />} />
        <Route path="/patient" element={<Guard role="patient"><PatientDash /></Guard>} />
        <Route path="/doctor" element={<Guard role="doctor"><DoctorDash /></Guard>} />
        <Route path="/admin" element={<Guard role="admin"><AdminDash /></Guard>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
