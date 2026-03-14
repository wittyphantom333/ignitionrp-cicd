'use client';

import { useEffect, useState } from 'react';
import {
  Server,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Terminal,
  FolderGit2,
} from 'lucide-react';

interface StatusResult {
  success: boolean;
  message: string;
}

interface ProjectOption {
  id: string;
  name: string;
  gogs_owner: string;
  gogs_repo: string;
}

function ServerCard({
  title,
  subtitle,
  testType,
  gitType,
  projectId,
}: {
  title: string;
  subtitle: string;
  testType: string;
  gitType: string;
  projectId: string;
}) {
  const [sshStatus, setSshStatus] = useState<StatusResult | null>(null);
  const [gitStatus, setGitStatus] = useState<StatusResult | null>(null);
  const [testingSsh, setTestingSsh] = useState(false);
  const [testingGit, setTestingGit] = useState(false);

  const testConnection = async (type: string, setStatus: (r: StatusResult) => void, setTesting: (b: boolean) => void) => {
    setTesting(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type }),
      });
      const data = await res.json();
      setStatus(data);
    } catch {
      setStatus({ success: false, message: 'Network error' });
    }
    setTesting(false);
  };

  return (
    <div className="bg-card border border-border rounded-xl p-6">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center">
          <Server className="w-5 h-5 text-accent" />
        </div>
        <div>
          <h3 className="font-semibold">{title}</h3>
          <p className="text-xs text-muted">{subtitle}</p>
        </div>
      </div>

      <div className="space-y-3">
        {/* SSH Test */}
        <div className="flex items-center justify-between p-3 bg-background rounded-lg border border-border">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-muted" />
            <span className="text-sm">SSH Connection</span>
          </div>
          <button
            onClick={() => testConnection(testType, setSshStatus, setTestingSsh)}
            disabled={testingSsh}
            className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-accent/10 text-accent hover:bg-accent/20 rounded-lg transition disabled:opacity-50"
          >
            {testingSsh ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
            Test
          </button>
        </div>
        {sshStatus && (
          <div className={`p-3 rounded-lg text-sm flex items-start gap-2 ${
            sshStatus.success ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'
          }`}>
            {sshStatus.success ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
            <pre className="whitespace-pre-wrap font-mono text-xs">{sshStatus.message}</pre>
          </div>
        )}

        {/* Git Status */}
        <div className="flex items-center justify-between p-3 bg-background rounded-lg border border-border">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-muted" />
            <span className="text-sm">Git Status</span>
          </div>
          <button
            onClick={() => testConnection(gitType, setGitStatus, setTestingGit)}
            disabled={testingGit}
            className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-accent/10 text-accent hover:bg-accent/20 rounded-lg transition disabled:opacity-50"
          >
            {testingGit ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
            Check
          </button>
        </div>
        {gitStatus && (
          <div className={`p-3 rounded-lg text-sm flex items-start gap-2 ${
            gitStatus.success ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'
          }`}>
            {gitStatus.success ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
            <pre className="whitespace-pre-wrap font-mono text-xs">{gitStatus.message}</pre>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ServersPage() {
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [selectedProject, setSelectedProject] = useState('');
  const [gogsStatus, setGogsStatus] = useState<StatusResult | null>(null);
  const [testingGogs, setTestingGogs] = useState(false);

  useEffect(() => {
    fetch('/api/projects')
      .then(r => r.json())
      .then(d => {
        const p = (d.projects || []) as ProjectOption[];
        setProjects(p);
        if (p.length > 0) setSelectedProject(p[0].id);
      })
      .catch(() => {});
  }, []);

  const testGogs = async () => {
    if (!selectedProject) return;
    setTestingGogs(true);
    try {
      const res = await fetch(`/api/projects/${selectedProject}/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'gogs' }),
      });
      const data = await res.json();
      setGogsStatus(data);
    } catch {
      setGogsStatus({ success: false, message: 'Network error' });
    }
    setTestingGogs(false);
  };

  return (
    <div className="max-w-6xl mx-auto fade-in">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Servers</h1>
        <p className="text-muted mt-1">Check the status of your connected servers</p>
      </div>

      {/* Project selector */}
      <div className="mb-6 flex items-center gap-3">
        <FolderGit2 className="w-4 h-4 text-muted" />
        <select
          value={selectedProject}
          onChange={e => { setSelectedProject(e.target.value); setGogsStatus(null); }}
          className="px-3 py-1.5 bg-background border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-accent/50"
        >
          <option value="">Select a project...</option>
          {projects.map(p => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>

      {!selectedProject ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center text-muted">
          <FolderGit2 className="w-10 h-10 mx-auto mb-3 opacity-40" />
          <p className="font-medium">Select a project to test connections</p>
        </div>
      ) : (
        <>
          {/* Gogs */}
          <div className="bg-card border border-border rounded-xl p-6 mb-4">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-success/10 flex items-center justify-center">
                  <svg className="w-5 h-5 text-success" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                    <circle cx="12" cy="12" r="3" />
                    <path d="M12 1v6m0 6v6m-7-7h6m6 0h6" strokeLinecap="round" />
                  </svg>
                </div>
                <div>
                  <h3 className="font-semibold">Gogs Repository</h3>
                  <p className="text-xs text-muted">Git repository server</p>
                </div>
              </div>
              <button
                onClick={testGogs}
                disabled={testingGogs}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium bg-accent/10 text-accent hover:bg-accent/20 rounded-lg transition disabled:opacity-50"
              >
                {testingGogs ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                Test Connection
              </button>
            </div>
            {gogsStatus && (
              <div className={`p-3 rounded-lg text-sm flex items-center gap-2 ${
                gogsStatus.success ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'
              }`}>
                {gogsStatus.success ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                {gogsStatus.message}
              </div>
            )}
          </div>

          {/* Server Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ServerCard
              title="Development Server"
              subtitle="Source code origin"
              testType="dev_ssh"
              gitType="dev_git"
              projectId={selectedProject}
            />
            <ServerCard
              title="Production Server"
              subtitle="Live deployment target"
              testType="prod_ssh"
              gitType="prod_git"
              projectId={selectedProject}
            />
          </div>
        </>
      )}
    </div>
  );
}
