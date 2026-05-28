import { useEffect, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useAuth } from './hooks/useAuth';
import socket from './lib/socket';
import Header from './components/common/Header';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import ColorGame from './pages/ColorGame';
import Lucky7 from './pages/Lucky7';
import Crash from './pages/Crash';
import Trivia from './pages/Trivia';
import Admin from './pages/Admin';

function RequireAuth({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  return children;
}

function AppContent() {
  const { user, logout, updateUserTokens } = useAuth();

  useEffect(() => {
    if (user && localStorage.getItem('token')) {
      socket.auth.token = localStorage.getItem('token');
      socket.connect();
    }
    return () => { socket.disconnect(); };
  }, []);

  const handleTokenUpdate = useCallback((newBalance) => {
    updateUserTokens(newBalance);
  }, [updateUserTokens]);

  // Keep token balance in sync on any page (not just inside the game)
  useEffect(() => {
    function onTokenUpdate(data) {
      if (data.userId === user?.user_id) handleTokenUpdate(data.newBalance);
    }
    socket.on('token:updated', onTokenUpdate);
    return () => socket.off('token:updated', onTokenUpdate);
  }, [user?.user_id, handleTokenUpdate]);

  return (
    <div className="min-h-screen flex flex-col">
      {user && <Header user={user} onLogout={logout} />}
      <main className="flex-1">
        <Routes>
          <Route path="/login"    element={!user ? <Login />    : <Navigate to="/dashboard" replace />} />
          <Route path="/register" element={!user ? <Register /> : <Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={
            <RequireAuth>
              <Dashboard user={user} />
            </RequireAuth>
          } />
          <Route path="/games/color-game" element={
            <RequireAuth>
              <ColorGame user={user} onTokenUpdate={handleTokenUpdate} />
            </RequireAuth>
          } />
          <Route path="/games/lucky7" element={
            <RequireAuth><Lucky7 user={user} onTokenUpdate={handleTokenUpdate} /></RequireAuth>
          } />
          <Route path="/games/crash" element={
            <RequireAuth><Crash user={user} onTokenUpdate={handleTokenUpdate} /></RequireAuth>
          } />
          <Route path="/games/trivia" element={
            <RequireAuth><Trivia user={user} onTokenUpdate={handleTokenUpdate} /></RequireAuth>
          } />
          {/* Legacy redirect */}
          <Route path="/game" element={<Navigate to="/games/color-game" replace />} />
          <Route path="/admin" element={
            <RequireAuth>
              <Admin user={user} />
            </RequireAuth>
          } />
          <Route path="*" element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />
        </Routes>
      </main>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#1a1245',
            color: '#e2e8f0',
            border: '1px solid #2d2060',
          },
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
