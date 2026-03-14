'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Rocket,
  Plus,
  CheckCircle2,
  AlertCircle,
  Clock,
  Loader2,
  X,
  FolderGit2,
} from 'lucide-react';

interface Deployment {
  id: string;
  project_id: string;
  title: string;
  status: string;
  commit_message: string;
  branch_source: string;
  branch_target: string;
  pr_number: number | null;
  created_at: string;
  completed_at: string | null;
}

interface ProjectOption {
  id: string;
  name: string;
  gogs_owner: string;
  gogs_repo: string;
}

function StatusBadge({ status }: { status: string }) {
  const running = status.startsWith('running_');
  if (status === 'completed') return <CheckCircle2 className="w-4 h-4 text-success" />;
  if (status === 'failed') return <AlertCircle className="w-4 h-4 text-danger" />;
  if (running) return <Loader2 className="w-4 h-4 text-accent animate-spin" />;
  return <Clock className="w-4 h-4 text-warning" />;
}

function statusLabel(status: string): string {
  const labels: Record<string, string> = {
    pending: 'Pending',
    completed: 'Completed',
    failed: 'Failed',
    running_commit_push: 'Committing & Pushing',
    running_create_pr: 'Creating PR',
    running_merge_pr: 'Merging PR',
    running_pull_production: 'Pulling to Production',
    awaiting_next: 'Awaiting Next Step',
  };
  return labels[status] || status;
}

export default function DeployPage() {
  const router = useRouter();
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [projectMap, setProjectMap] = useState<Record<string, string>>({});
  const [selectedProject, setSelectedProject] = useState('');
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', commit_message: '', project_id: '' });
  const [error, setError] = useState('');

  useEffect(() => {
    // Fetch projects first
    fetch('/api/projects')
      .then(r => r.json())
      .then(d => {
        const p = (d.projects || []) as ProjectOption[];
        setProjects(p);
        const map: Record<string, string> = {};
        p.forEach((proj: ProjectOption) => { map[proj.id] = proj.name; });
        setProjectMap(map);
      })
      .catch(() => {});
  }, []);

  const fetchDeployments = (projectId?: string) => {
    const url = projectId ? `/api/deployments?project_id=${projectId}` : '/api/deployments';
    fetch(url)
      .then(res => res.json())
      .then(data => {
        setDeployments(data.deployments || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => {
    fetchDeployments(selectedProject || undefined);
  }, [selectedProject]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError('');

    if (!form.project_id) {
      setError('Please select a project');
      setCreating(false);
      return;
    }

    try {
      const res = await fetch('/api/deployments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || 'Failed to create deployment');
        setCreating(false);
        return;
      }

      const data = await res.json();
      router.push(`/deploy/${data.deployment.id}`);
    } catch {
      setError('Network error');
      setCreating(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto fade-in">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Deployments</h1>
          <p className="text-muted mt-1">Manage your CI/CD pipeline</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2 bg-accent hover:bg-accent-hover text-white font-medium rounded-lg transition"
        >
          <Plus className="w-4 h-4" />
          New Deployment
        </button>
      </div>

      {/* Project Filter */}
      {projects.length > 1 && (
        <div className="mb-4 flex items-center gap-3">
          <FolderGit2 className="w-4 h-4 text-muted" />
          <select
            value={selectedProject}
            onChange={e => { setSelectedProject(e.target.value); setLoading(true); }}
            className="px-3 py-1.5 bg-background border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent/50"
          >
            <option value="">All Projects</option>
            {projects.map(p => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
      )}

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-xl w-full max-w-lg shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-border">
              <h3 className="font-semibold">New Deployment</h3>
              <button onClick={() => setShowCreate(false)} className="text-muted hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-4">
              {error && (
                <div className="p-3 rounded-lg bg-danger/10 border border-danger/20 text-danger text-sm">
                  {error}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-foreground/80 mb-1.5">
                  Project <span className="text-danger">*</span>
                </label>
                <select
                  value={form.project_id}
                  onChange={e => setForm({ ...form, project_id: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground focus:outline-none focus:ring-2 focus:ring-accent/50"
                  required
                >
                  <option value="">Select a project...</option>
                  {projects.map(p => (
                    <option key={p.id} value={p.id}>{p.name}{p.gogs_owner && p.gogs_repo ? ` (${p.gogs_owner}/${p.gogs_repo})` : ''}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground/80 mb-1.5">
                  Title <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={e => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent/50 transition"
                  placeholder="e.g., Add vehicle shop update"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground/80 mb-1.5">
                  Commit Message <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  value={form.commit_message}
                  onChange={e => setForm({ ...form, commit_message: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent/50 transition"
                  placeholder="e.g., feat: add vehicle shop features"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground/80 mb-1.5">
                  Description
                </label>
                <textarea
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent/50 transition resize-none"
                  placeholder="Optional description for the PR body..."
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="flex-1 py-2 px-4 bg-background border border-border text-foreground font-medium rounded-lg hover:bg-card-hover transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="flex-1 py-2 px-4 bg-accent hover:bg-accent-hover text-white font-medium rounded-lg transition disabled:opacity-50"
                >
                  {creating ? 'Creating...' : 'Create Deployment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deployments List */}
      <div className="bg-card border border-border rounded-xl">
        {loading ? (
          <div className="p-8 text-center text-muted">
            <Loader2 className="w-6 h-6 mx-auto animate-spin mb-2" />
            Loading deployments...
          </div>
        ) : deployments.length === 0 ? (
          <div className="p-12 text-center text-muted">
            <Rocket className="w-10 h-10 mx-auto mb-3 opacity-40" />
            <p className="font-medium">No deployments yet</p>
            <p className="text-sm mt-1">Click &quot;New Deployment&quot; to get started</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {deployments.map(dep => (
              <Link
                key={dep.id}
                href={`/deploy/${dep.id}`}
                className="flex items-center gap-4 px-5 py-4 hover:bg-card-hover transition group"
              >
                <StatusBadge status={dep.status} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-sm">{dep.title}</p>
                    {projectMap[dep.project_id] && (
                      <span className="text-xs bg-accent/10 text-accent px-1.5 py-0.5 rounded">
                        {projectMap[dep.project_id]}
                      </span>
                    )}
                    {dep.pr_number && (
                      <span className="text-xs bg-accent/10 text-accent px-1.5 py-0.5 rounded">PR #{dep.pr_number}</span>
                    )}
                  </div>
                  <p className="text-xs text-muted mt-0.5 truncate">{dep.commit_message}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs text-muted">{statusLabel(dep.status)}</p>
                  <p className="text-xs text-muted/60 mt-0.5">
                    {dep.branch_source} → {dep.branch_target}
                  </p>
                </div>
                <span className="text-xs text-muted whitespace-nowrap">
                  {new Date(dep.created_at).toLocaleDateString()}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
