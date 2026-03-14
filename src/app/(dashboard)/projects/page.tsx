'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  FolderGit2,
  Plus,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Settings,
  Trash2,
  X,
} from 'lucide-react';

interface ProjectSummary {
  id: string;
  name: string;
  description: string;
  enabled: number;
  gogs_owner: string;
  gogs_repo: string;
  created_at: string;
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);

  const fetchProjects = () => {
    fetch('/api/projects')
      .then(r => r.json())
      .then(d => { setProjects(d.projects || []); setLoading(false); })
      .catch(() => setLoading(false));
  };

  useEffect(() => { fetchProjects(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName, description: newDesc }),
      });
      if (!res.ok) {
        const d = await res.json();
        setError(d.error || 'Failed');
        setCreating(false);
        return;
      }
      setShowCreate(false);
      setNewName('');
      setNewDesc('');
      setMessage('Project created');
      setTimeout(() => setMessage(''), 3000);
      fetchProjects();
    } catch {
      setError('Network error');
    }
    setCreating(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this project and all its data?')) return;
    setDeleting(id);
    try {
      await fetch(`/api/projects/${id}`, { method: 'DELETE' });
      fetchProjects();
    } catch { /* */ }
    setDeleting(null);
  };

  return (
    <div className="max-w-6xl mx-auto fade-in">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Projects</h1>
          <p className="text-muted mt-1">Manage your repositories and CI/CD pipelines</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2 bg-accent hover:bg-accent-hover text-white font-medium rounded-lg transition"
        >
          <Plus className="w-4 h-4" />
          New Project
        </button>
      </div>

      {message && (
        <div className="mb-4 p-3 rounded-lg bg-success/10 border border-success/20 text-success text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {message}
        </div>
      )}

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <h3 className="font-semibold">New Project</h3>
              <button onClick={() => setShowCreate(false)} className="text-muted hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-4">
              {error && (
                <div className="p-3 rounded-lg bg-danger/10 border border-danger/20 text-danger text-sm flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" /> {error}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-foreground/80 mb-1.5">
                  Project Name <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={e => setNewName(e.target.value)}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent/50"
                  placeholder="e.g., FiveM Server Core"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground/80 mb-1.5">Description</label>
                <input
                  type="text"
                  value={newDesc}
                  onChange={e => setNewDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent/50"
                  placeholder="Optional description..."
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowCreate(false)}
                  className="flex-1 py-2 px-4 bg-background border border-border text-foreground font-medium rounded-lg hover:bg-card-hover transition">
                  Cancel
                </button>
                <button type="submit" disabled={creating}
                  className="flex-1 py-2 px-4 bg-accent hover:bg-accent-hover text-white font-medium rounded-lg transition disabled:opacity-50">
                  {creating ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Projects List */}
      <div className="bg-card border border-border rounded-xl">
        {loading ? (
          <div className="p-8 text-center text-muted">
            <Loader2 className="w-6 h-6 mx-auto animate-spin mb-2" />Loading...
          </div>
        ) : projects.length === 0 ? (
          <div className="p-12 text-center text-muted">
            <FolderGit2 className="w-10 h-10 mx-auto mb-3 opacity-40" />
            <p className="font-medium">No projects yet</p>
            <p className="text-sm mt-1">Create your first project to configure a repository pipeline</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {projects.map(p => (
              <div key={p.id} className="flex items-center gap-4 px-5 py-4 hover:bg-card-hover transition group">
                <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center shrink-0">
                  <FolderGit2 className="w-5 h-5 text-accent" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-sm">{p.name}</p>
                    {p.gogs_owner && p.gogs_repo && (
                      <span className="text-xs text-muted bg-background px-1.5 py-0.5 rounded">
                        {p.gogs_owner}/{p.gogs_repo}
                      </span>
                    )}
                    {!p.enabled && (
                      <span className="text-xs text-warning bg-warning/10 px-1.5 py-0.5 rounded">Disabled</span>
                    )}
                  </div>
                  {p.description && <p className="text-xs text-muted mt-0.5 truncate">{p.description}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href={`/projects/${p.id}`}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-accent/10 text-accent hover:bg-accent/20 rounded-lg transition"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    Configure
                  </Link>
                  <button
                    onClick={() => handleDelete(p.id)}
                    disabled={deleting === p.id}
                    className="p-1.5 text-muted hover:text-danger rounded-lg hover:bg-danger/10 transition disabled:opacity-50"
                  >
                    {deleting === p.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
