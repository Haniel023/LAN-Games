import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../hooks/useAuth';
import socket from '../lib/socket';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', displayName: '', password: '' });
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await register(form.username, form.password, form.displayName);
      socket.auth.token = localStorage.getItem('token');
      socket.connect();
      toast.success('Account created! You got 100 free tokens 🎉');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-perya-gold mb-1">🎲 LAN Games</h1>
          <p className="text-slate-400">Join the fun — get 100 free tokens!</p>
        </div>

        <div className="bg-perya-card border border-perya-border rounded-2xl p-6">
          <h2 className="text-xl font-semibold text-white mb-5">Create account</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm text-slate-400 mb-1">Display Name</label>
              <input
                type="text"
                value={form.displayName}
                onChange={e => setForm(f => ({ ...f, displayName: e.target.value }))}
                className="w-full bg-perya-bg border border-perya-border rounded-lg px-3 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-perya-gold"
                placeholder="Your name (shown to others)"
                required
              />
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">Username</label>
              <input
                type="text"
                value={form.username}
                onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
                className="w-full bg-perya-bg border border-perya-border rounded-lg px-3 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-perya-gold"
                placeholder="3–20 characters"
                required
                minLength={3}
                maxLength={20}
              />
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-1">Password</label>
              <input
                type="password"
                value={form.password}
                onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                className="w-full bg-perya-bg border border-perya-border rounded-lg px-3 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-perya-gold"
                placeholder="At least 4 characters"
                required
                minLength={4}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-perya-gold hover:bg-perya-gold-dark text-black font-bold py-3 rounded-lg transition-colors disabled:opacity-50"
            >
              {loading ? 'Creating…' : 'Create Account'}
            </button>
          </form>
          <p className="mt-4 text-center text-sm text-slate-400">
            Already have one?{' '}
            <Link to="/login" className="text-perya-gold hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
