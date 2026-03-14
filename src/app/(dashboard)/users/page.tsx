'use client';

import { useEffect, useState } from 'react';
import {
  Users as UsersIcon,
  Plus,
  Trash2,
  Loader2,
  Shield,
  User,
  X,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

interface UserRecord {
  id: string;
  username: string;
  display_name: string;
  role: string;
  cfx_id: string | null;
  cfx_name: string | null;
  is_active: number;
  created_at: string;
}

interface CfxAllowed {
  id: string;
  cfx_identifier: string;
  cfx_name: string;
  role: string;
  created_at: string;
}

export default function UsersPage() {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [allowedCfx, setAllowedCfx] = useState<CfxAllowed[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [showAddCfx, setShowAddCfx] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [newUser, setNewUser] = useState({ username: '', password: '', display_name: '', role: 'user' });
  const [newCfx, setNewCfx] = useState({ cfx_identifier: '', cfx_name: '', role: 'user' });

  const fetchUsers = async () => {
    try {
      const res = await fetch('/api/users');
      const data = await res.json();
      setUsers(data.users || []);
      setAllowedCfx(data.allowedCfx || []);
    } catch { /* ignore */ }
    setLoading(false);
  };

  useEffect(() => { fetchUsers(); }, []);

  const handleAction = async (action: string, data: Record<string, unknown>) => {
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...data }),
      });
      const result = await res.json();
      if (res.ok) {
        setMessage({ type: 'success', text: 'Action completed successfully' });
        fetchUsers();
      } else {
        setMessage({ type: 'error', text: result.error || 'Failed' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Network error' });
    }
    setTimeout(() => setMessage(null), 3000);
  };

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleAction('create_user', newUser);
    setShowCreateUser(false);
    setNewUser({ username: '', password: '', display_name: '', role: 'user' });
  };

  const addCfxUser = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleAction('add_cfx_user', newCfx);
    setShowAddCfx(false);
    setNewCfx({ cfx_identifier: '', cfx_name: '', role: 'user' });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-muted" />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto fade-in">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">User Management</h1>
        <p className="text-muted mt-1">Manage local accounts and CFX/FiveM access</p>
      </div>

      {message && (
        <div className={`mb-4 p-3 rounded-lg flex items-center gap-2 text-sm ${
          message.type === 'success'
            ? 'bg-success/10 border border-success/20 text-success'
            : 'bg-danger/10 border border-danger/20 text-danger'
        }`}>
          {message.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {message.text}
        </div>
      )}

      {/* Local Users */}
      <div className="bg-card border border-border rounded-xl mb-6">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <UsersIcon className="w-4 h-4 text-accent" />
            <h2 className="font-semibold text-sm">Local Accounts</h2>
          </div>
          <button
            onClick={() => setShowCreateUser(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-accent hover:bg-accent-hover text-white rounded-lg transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Add User
          </button>
        </div>
        {users.length === 0 ? (
          <div className="p-8 text-center text-muted">No users found</div>
        ) : (
          <div className="divide-y divide-border">
            {users.map(u => (
              <div key={u.id} className="px-5 py-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                    u.role === 'admin' ? 'bg-accent/20' : 'bg-background'
                  }`}>
                    {u.role === 'admin' ? <Shield className="w-4 h-4 text-accent" /> : <User className="w-4 h-4 text-muted" />}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{u.display_name}</p>
                    <p className="text-xs text-muted">
                      @{u.username} · {u.role}
                      {u.cfx_id && ` · CFX: ${u.cfx_name || u.cfx_id}`}
                      {!u.is_active && <span className="text-danger ml-1">(disabled)</span>}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={u.role}
                    onChange={e => handleAction('update_user', { id: u.id, role: e.target.value })}
                    className="text-xs bg-background border border-border rounded px-2 py-1 text-foreground"
                  >
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                  </select>
                  <button
                    onClick={() => handleAction('update_user', { id: u.id, is_active: u.is_active ? 0 : 1 })}
                    className={`text-xs px-2 py-1 rounded border transition ${
                      u.is_active
                        ? 'border-warning/20 text-warning hover:bg-warning/10'
                        : 'border-success/20 text-success hover:bg-success/10'
                    }`}
                  >
                    {u.is_active ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    onClick={() => {
                      if (confirm('Delete this user?')) {
                        handleAction('delete_user', { id: u.id });
                      }
                    }}
                    className="text-muted hover:text-danger transition p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* CFX Allowed Users */}
      <div className="bg-card border border-border rounded-xl">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Shield className="w-4 h-4 text-success" />
            <div>
              <h2 className="font-semibold text-sm">CFX/FiveM Allowlist</h2>
              <p className="text-xs text-muted">Users allowed to sign in via CFX OAuth</p>
            </div>
          </div>
          <button
            onClick={() => setShowAddCfx(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-success/10 text-success hover:bg-success/20 rounded-lg transition"
          >
            <Plus className="w-3.5 h-3.5" />
            Add CFX User
          </button>
        </div>
        {allowedCfx.length === 0 ? (
          <div className="p-8 text-center text-muted">
            <p>No CFX users in allowlist</p>
            <p className="text-xs mt-1">Add CFX identifiers to allow FiveM authentication</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {allowedCfx.map(c => (
              <div key={c.id} className="px-5 py-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">{c.cfx_name || c.cfx_identifier}</p>
                  <p className="text-xs text-muted font-mono">{c.cfx_identifier} · {c.role}</p>
                </div>
                <button
                  onClick={() => handleAction('remove_cfx_user', { cfx_identifier: c.cfx_identifier })}
                  className="text-muted hover:text-danger transition p-1"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create User Modal */}
      {showCreateUser && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <h3 className="font-semibold">Create Local Account</h3>
              <button onClick={() => setShowCreateUser(false)} className="text-muted hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={createUser} className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1.5">Display Name</label>
                <input
                  type="text"
                  value={newUser.display_name}
                  onChange={e => setNewUser({ ...newUser, display_name: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent/50"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">Username</label>
                <input
                  type="text"
                  value={newUser.username}
                  onChange={e => setNewUser({ ...newUser, username: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent/50"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">Password</label>
                <input
                  type="password"
                  value={newUser.password}
                  onChange={e => setNewUser({ ...newUser, password: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent/50"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">Role</label>
                <select
                  value={newUser.role}
                  onChange={e => setNewUser({ ...newUser, role: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent/50"
                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateUser(false)}
                  className="flex-1 py-2 px-4 bg-background border border-border rounded-lg hover:bg-card-hover transition text-sm"
                >
                  Cancel
                </button>
                <button type="submit" className="flex-1 py-2 px-4 bg-accent hover:bg-accent-hover text-white rounded-lg transition text-sm">
                  Create User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add CFX User Modal */}
      {showAddCfx && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <h3 className="font-semibold">Add CFX User to Allowlist</h3>
              <button onClick={() => setShowAddCfx(false)} className="text-muted hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={addCfxUser} className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1.5">CFX Identifier</label>
                <input
                  type="text"
                  value={newCfx.cfx_identifier}
                  onChange={e => setNewCfx({ ...newCfx, cfx_identifier: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent/50"
                  placeholder="e.g., fivem:12345"
                  required
                />
                <p className="text-xs text-muted mt-1">The unique CFX identifier from their FiveM profile</p>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">Display Name (optional)</label>
                <input
                  type="text"
                  value={newCfx.cfx_name}
                  onChange={e => setNewCfx({ ...newCfx, cfx_name: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent/50"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5">Role</label>
                <select
                  value={newCfx.role}
                  onChange={e => setNewCfx({ ...newCfx, role: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent/50"
                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddCfx(false)}
                  className="flex-1 py-2 px-4 bg-background border border-border rounded-lg hover:bg-card-hover transition text-sm"
                >
                  Cancel
                </button>
                <button type="submit" className="flex-1 py-2 px-4 bg-success/90 hover:bg-success text-white rounded-lg transition text-sm">
                  Add to Allowlist
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
