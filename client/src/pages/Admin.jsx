import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import UserManager from '../components/admin/UserManager';

export default function Admin({ user }) {
  const navigate = useNavigate();

  if (!user?.is_admin) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <p className="text-red-400 text-lg">Access denied — admins only.</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => navigate('/game')}
          className="p-2 rounded-lg hover:bg-perya-card transition-colors text-slate-400 hover:text-white"
        >
          <ArrowLeft size={18} />
        </button>
        <h1 className="text-xl font-bold text-white">Admin Panel</h1>
      </div>

      <div className="bg-perya-card border border-perya-border rounded-2xl p-5">
        <h2 className="text-sm font-bold text-perya-gold mb-4">User Management</h2>
        <UserManager />
      </div>
    </div>
  );
}
