'use client';

import { useEffect, useState } from 'react';
import {
  GitPullRequest,
  ExternalLink,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Clock,
  FolderGit2,
} from 'lucide-react';

interface PR {
  id: number;
  number: number;
  title: string;
  body: string;
  state: string;
  html_url: string;
  user: { login: string; full_name: string };
  head: { ref: string };
  base: { ref: string };
  created_at: string;
  merged: boolean;
}

interface ProjectOption {
  id: string;
  name: string;
  gogs_owner: string;
  gogs_repo: string;
}

export default function PullRequestsPage() {
  const [prs, setPrs] = useState<PR[]>([]);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'open' | 'closed' | 'all'>('open');

  useEffect(() => {
    fetch('/api/projects')
      .then(r => r.json())
      .then(d => {
        const p = (d.projects || []) as ProjectOption[];
        setProjects(p);
        if (p.length > 0 && !selectedProject) {
          setSelectedProject(p[0].id);
        }
      })
      .catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedProject) {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetch(`/api/gogs/pulls?state=${filter}&project_id=${selectedProject}`)
      .then(res => res.json())
      .then(data => {
        if (data.error) {
          setError(data.error);
          setPrs([]);
        } else {
          setPrs(data.prs || []);
          setError('');
        }
        setLoading(false);
      })
      .catch(() => {
        setError('Failed to fetch pull requests');
        setLoading(false);
      });
  }, [filter, selectedProject]);

  return (
    <div className="max-w-6xl mx-auto fade-in">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Pull Requests</h1>
          <p className="text-muted mt-1">View pull requests from your Gogs repositories</p>
        </div>
        <div className="flex bg-background border border-border rounded-lg overflow-hidden">
          {(['open', 'closed', 'all'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 text-sm font-medium transition capitalize ${
                filter === f
                  ? 'bg-accent text-white'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Project selector */}
      <div className="mb-4 flex items-center gap-3">
        <FolderGit2 className="w-4 h-4 text-muted" />
        <select
          value={selectedProject}
          onChange={e => setSelectedProject(e.target.value)}
          className="px-3 py-1.5 bg-background border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent/50"
        >
          <option value="">Select a project...</option>
          {projects.map(p => (
            <option key={p.id} value={p.id}>{p.name}{p.gogs_owner && p.gogs_repo ? ` (${p.gogs_owner}/${p.gogs_repo})` : ''}</option>
          ))}
        </select>
      </div>

      {error && (
        <div className="mb-4 p-4 rounded-xl bg-danger/10 border border-danger/20 text-danger flex items-center gap-2">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      <div className="bg-card border border-border rounded-xl">
        {!selectedProject ? (
          <div className="p-12 text-center text-muted">
            <FolderGit2 className="w-10 h-10 mx-auto mb-3 opacity-40" />
            <p className="font-medium">Select a project above</p>
          </div>
        ) : loading ? (
          <div className="p-8 text-center text-muted">
            <Loader2 className="w-6 h-6 mx-auto animate-spin mb-2" />
            Loading pull requests...
          </div>
        ) : prs.length === 0 ? (
          <div className="p-12 text-center text-muted">
            <GitPullRequest className="w-10 h-10 mx-auto mb-3 opacity-40" />
            <p className="font-medium">No {filter} pull requests</p>
            <p className="text-sm mt-1">Pull requests from your Gogs repository will appear here</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {prs.map(pr => (
              <div key={pr.id} className="px-5 py-4 hover:bg-card-hover transition">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <div className="mt-1">
                      {pr.merged ? (
                        <CheckCircle2 className="w-5 h-5 text-accent" />
                      ) : pr.state === 'open' ? (
                        <GitPullRequest className="w-5 h-5 text-success" />
                      ) : (
                        <Clock className="w-5 h-5 text-muted" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-sm">{pr.title}</h3>
                        <span className="text-xs text-muted">#{pr.number}</span>
                      </div>
                      <p className="text-xs text-muted mt-1">
                        {pr.head.ref} → {pr.base.ref} · by {pr.user.full_name || pr.user.login}
                      </p>
                      {pr.body && (
                        <p className="text-xs text-muted/70 mt-1 truncate max-w-lg">{pr.body}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full border ${
                      pr.merged ? 'bg-accent/10 text-accent border-accent/20' :
                      pr.state === 'open' ? 'bg-success/10 text-success border-success/20' :
                      'bg-muted/10 text-muted border-muted/20'
                    }`}>
                      {pr.merged ? 'Merged' : pr.state}
                    </span>
                    <a
                      href={pr.html_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-muted hover:text-accent transition"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
