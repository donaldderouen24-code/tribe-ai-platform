import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import axios from 'axios';
import { Toaster, toast } from 'sonner';
import LandingPage from './pages/LandingPage';
import Dashboard from './pages/Dashboard';
import './App.css';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Configure axios defaults
axios.defaults.withCredentials = true;

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processingSession, setProcessingSession] = useState(false);

  // Check for existing session on mount
  useEffect(() => {
    checkSession();
  }, []);

  // Handle Google OAuth session_id from URL fragment
  useEffect(() => {
    const hash = window.location.hash;
    if (hash.includes('session_id=')) {
      const sessionId = hash.split('session_id=')[1].split('&')[0];
      if (sessionId && !processingSession) {
        processGoogleAuth(sessionId);
      }
    }
  }, [processingSession]);

  const checkSession = async () => {
    try {
      const response = await axios.get(`${API}/auth/session`);
      if (response.data.authenticated) {
        setUser(response.data.user);
      }
    } catch (error) {
      // Not authenticated, that's fine
      console.log('No active session');
    } finally {
      setLoading(false);
    }
  };

  const processGoogleAuth = async (sessionId) => {
    setProcessingSession(true);
    try {
      const response = await axios.post(`${API}/auth/google`, {
        session_id: sessionId
      });
      
      if (response.data.success) {
        setUser(response.data.user);
        toast.success(`Welcome, ${response.data.user.name}!`);
        // Clean URL
        window.history.replaceState({}, document.title, '/dashboard');
      }
    } catch (error) {
      toast.error('Authentication failed. Please try again.');
      window.history.replaceState({}, document.title, '/');
    } finally {
      setProcessingSession(false);
    }
  };

  const handleLogout = async () => {
    try {
      await axios.post(`${API}/auth/logout`);
      setUser(null);
      toast.success('Logged out successfully');
    } catch (error) {
      toast.error('Logout failed');
    }
  };

  if (loading || processingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
        <div className="text-center">
          <div className="inline-block w-16 h-16 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
          <p className="mt-4 text-cyan-400 text-lg font-light">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="App">
      <Toaster position="top-right" richColors />
      <BrowserRouter>
        <Routes>
          <Route 
            path="/" 
            element={user ? <Navigate to="/dashboard" /> : <LandingPage setUser={setUser} />} 
          />
          <Route 
            path="/dashboard" 
            element={user ? <Dashboard user={user} onLogout={handleLogout} /> : <Navigate to="/" />} 
          />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;