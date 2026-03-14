'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from '@/components/SessionProvider';
import {
  Rocket,
  GitPullRequest,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRight,
} from 'lucide-react';

interface Deployment {
  id: string;
  project_id: string;
  title: string;
  status: string;
  commit_message: string;
  created_at: string;
  completed_at: string | null;
  pr_number: number | null;
}

function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { color: string; label: string }> = {
    pending: { color: 'bg-warning/10 text-warning border-warning/20', label: 'Pending' },
    completed: { color: 'bg-success/10 text-success border-success/20', label: 'Completed' },
    failed: { color: 'bg-danger/10 text-danger border-danger/20', label: 'Failed' },
    running_commit_push: { color: 'bg-accent/10 text-accent border-accent/20', label: 'Pushing...' },
    running_create_pr: { color: 'bg-accent/10 text-accent border-accent/20', label: 'Creating PR...' },
    running_merge_pr: { color: 'bg-accent/10 text-accent border-accent/20', label: 'Merging...' },
    running_pull_production: { color: 'bg-accent/10 text-accent border-accent/20', label: 'Pulling...' },
    awaiting_next: { color: 'bg-warning/10 text-warning border-warning/20', label: 'Awaiting' },
  };
  const { color, label } = config[status] || { color: 'bg-muted/10 text-muted border-muted/20', label: status };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full border ${color}`}>
      {label}
    </span>
  );
}

export default function DashboardPage() {
  const { user } = useSession();
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/deployments')
      .then(res => res.json())
      .then(data => {
        setDeployments(data.deployments || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const stats = {
    total: deployments.length,
    completed: deployments.filter(d => d.status === 'completed').length,
    failed: deployments.filter(d => d.status === 'failed').length,
    pending: deployments.filter(d => !['completed', 'failed'].includes(d.status)).length,
  };

  return (
    <div className="max-w-6xl mx-auto fade-in">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold">Welcome back, {user.name}</h1>
        <p className="text-muted mt-1">Here&apos;s your deployment overview</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total Deployments', value: stats.total, icon: Rocket, color: 'text-accent' },
          { label: 'Completed', value: stats.completed, icon: CheckCircle2, color: 'text-success' },
          { label: 'Failed', value: stats.failed, icon: AlertCircle, color: 'text-danger' },
          { label: 'In Progress', value: stats.pending, icon: Clock, color: 'text-warning' },
        ].map(stat => (
          <div key={stat.label} className="bg-card border border-border rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <stat.icon className={`w-5 h-5 ${stat.color}`} />
              <span className={`text-2xl font-bold ${stat.color}`}>{stat.value}</span>
            </div>
            <p className="text-sm text-muted">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
        <Link
          href="/deploy"
          className="bg-card border border-border rounded-xl p-5 hover:bg-card-hover hover:border-accent/30 transition-all group"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center">
                <Rocket className="w-5 h-5 text-accent" />
              </div>
              <div>
                <h3 className="font-semibold">New Deployment</h3>
                <p className="text-sm text-muted">Commit, PR & deploy</p>
              </div>
            </div>
            <ArrowRight className="w-5 h-5 text-muted group-hover:text-accent transition" />
          </div>
        </Link>
        <Link
          href="/pull-requests"
          className="bg-card border border-border rounded-xl p-5 hover:bg-card-hover hover:border-accent/30 transition-all group"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center">
                <GitPullRequest className="w-5 h-5 text-success" />
              </div>
              <div>
                <h3 className="font-semibold">Pull Requests</h3>
                <p className="text-sm text-muted">View & manage PRs</p>
              </div>
            </div>
            <ArrowRight className="w-5 h-5 text-muted group-hover:text-accent transition" />
          </div>
        </Link>
      </div>

      {/* Recent Deployments */}
      <div className="bg-card border border-border rounded-xl">
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <h2 className="font-semibold">Recent Deployments</h2>
          <Link href="/deploy" className="text-sm text-accent hover:text-accent-hover transition">
            View all
          </Link>
        </div>
        {loading ? (
          <div className="p-8 text-center text-muted">Loading deployments...</div>
        ) : deployments.length === 0 ? (
          <div className="p-8 text-center text-muted">
            <Rocket className="w-8 h-8 mx-auto mb-3 opacity-40" />
            <p>No deployments yet</p>
            <p className="text-sm mt-1">Create your first deployment to get started</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {deployments.slice(0, 10).map(dep => (
              <Link
                key={dep.id}
                href={`/deploy/${dep.id}`}
                className="flex items-center justify-between px-5 py-3 hover:bg-card-hover transition"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-sm truncate">{dep.title}</p>
                    {dep.pr_number && (
                      <span className="text-xs text-muted">#{dep.pr_number}</span>
                    )}
                  </div>
                  <p className="text-xs text-muted truncate mt-0.5">{dep.commit_message}</p>
                </div>
                <div className="flex items-center gap-3 ml-4">
                  <StatusBadge status={dep.status} />
                  <span className="text-xs text-muted whitespace-nowrap">
                    {new Date(dep.created_at).toLocaleDateString()}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
