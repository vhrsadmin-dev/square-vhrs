import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext.jsx';
import LoginPage from './pages/LoginPage.jsx';
import AppHost from './engine/AppHost.jsx';
import './react.css';

function RequireAuth({ children }) {
  const { user } = useAuth();
  if (!user) {
    const here = window.location.pathname + window.location.search;
    if (here !== '/' && here !== '/login') sessionStorage.setItem('sq.after-login', here);   // come back to the same page (e.g. /users) after signing in
    return <Navigate to="/login" replace />;
  }
  return children;
}

function App() {
  const { user, ready } = useAuth();
  if (!ready) return null;                       // the Square loading screen is still showing
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route path="/*" element={<RequireAuth><AppHost /></RequireAuth>} />
    </Routes>
  );
}

createRoot(document.getElementById('app')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
