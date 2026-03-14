'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  RefreshCw,
  FolderGit2,
} from 'lucide-react';

interface ProjectData {
  id: string;
  name: string;
  description: string;
  enabled: number;
  gogs_url: string;
  gogs_token: string;
  gogs_owner: string;
  gogs_repo: string;
  gogs_base_branch: string;
  gogs_dev_branch: string;
  git_author_name: string;
  git_author_email: string;
  dev_host: string;
  dev_port: number;
  dev_username: string;
  dev_password: string;
  dev_private_key: string;
  dev_repo_path: string;
  prod_host: string;
  prod_port: number;
  prod_username: string;
  prod_password: string;
  prod_private_key: string;
  prod_repo_path: string;
}

interface FieldDef {
  key: keyof ProjectData;
  label: string;
  secret?: boolean;
  textarea?: boolean;
  type?: string;
}

const SECTIONS: { title: string; description: string; testType?: string; fields: FieldDef[] }[] = [
  {
    title: 'General',
    description: 'Basic project information',
    fields: [
      { key: 'name', label: 'Project Name' },
      { key: 'description', label: 'Description' },
      { key: 'enabled', label: 'Enabled (1 = yes, 0 = no)', type: 'number' },
    ],
  },
  {
    title: 'Gogs Repository',
    description: 'Git server connection settings',
    testType: 'gogs',
    fields: [
      { key: 'gogs_url', label: 'Gogs Server URL (e.g., https://git.example.com)' },
      { key: 'gogs_token', label: 'Gogs API Access Token', secret: true },
      { key: 'gogs_owner', label: 'Repository Owner / Organization' },
      { key: 'gogs_repo', label: 'Repository Name' },
      { key: 'gogs_base_branch', label: 'Base / Production Branch' },
      { key: 'gogs_dev_branch', label: 'Development Branch' },
    ],
  },
  {
    title: 'Git Identity',
    description: 'Author name and email used for git commits on the remote server',
    fields: [
      { key: 'git_author_name', label: 'Author Name (e.g., IgnitionRP Bot)' },
      { key: 'git_author_email', label: 'Author Email (e.g., bot@ignitionrp.com)' },
    ],
  },
  {
    title: 'Development Server SSH',
    description: 'SSH connection to the development Linux host',
    testType: 'dev_ssh',
    fields: [
      { key: 'dev_host', label: 'Hostname / IP' },
      { key: 'dev_port', label: 'SSH Port', type: 'number' },
      { key: 'dev_username', label: 'SSH Username' },
      { key: 'dev_password', label: 'SSH Password', secret: true },
      { key: 'dev_private_key', label: 'SSH Private Key', secret: true, textarea: true },
      { key: 'dev_repo_path', label: 'Repository Path on Server' },
    ],
  },
  {
    title: 'Production Server SSH',
    description: 'SSH connection to the production Linux host',
    testType: 'prod_ssh',
    fields: [
      { key: 'prod_host', label: 'Hostname / IP' },
      { key: 'prod_port', label: 'SSH Port', type: 'number' },
      { key: 'prod_username', label: 'SSH Username' },
      { key: 'prod_password', label: 'SSH Password', secret: true },
      { key: 'prod_private_key', label: 'SSH Private Key', secret: true, textarea: true },
      { key: 'prod_repo_path', label: 'Repository Path on Server' },
    ],
  },
];

export default function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [project, setProject] = useState<ProjectData | null>(null);
  const [form, setForm] = useState<Record<string, string | number>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});
  const [testResults, setTestResults] = useState<Record<string, { success: boolean; message: string }>>({});
  const [testing, setTesting] = useState<Record<string, boolean>>({});

  useEffect(() => {
    fetch(`/api/projects/${id}`)
      .then(r => r.json())
      .then(d => {
        if (d.project) {
          setProject(d.project);
          const f: Record<string, string | number> = {};
          for (const [k, v] of Object.entries(d.project)) {
            f[k] = v as string | number;
          }
          setForm(f);
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/projects/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setMessage({ type: 'success', text: 'Project saved successfully' });
      } else {
        const d = await res.json();
        setMessage({ type: 'error', text: d.error || 'Failed to save' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Network error' });
    }
    setSaving(false);
    setTimeout(() => setMessage(null), 3000);
  };

  const handleTest = async (type: string) => {
    setTesting(prev => ({ ...prev, [type]: true }));
    try {
      const res = await fetch(`/api/projects/${id}/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type }),
      });
      const data = await res.json();
      setTestResults(prev => ({ ...prev, [type]: data }));
    } catch {
      setTestResults(prev => ({ ...prev, [type]: { success: false, message: 'Network error' } }));
    }
    setTesting(prev => ({ ...prev, [type]: false }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-muted" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="text-center py-12">
        <p className="text-muted">Project not found</p>
        <Link href="/projects" className="text-accent hover:text-accent-hover mt-2 inline-block">
          Back to projects
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto fade-in">
      <div className="mb-6">
        <Link href="/projects" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground transition mb-4">
          <ArrowLeft className="w-4 h-4" /> Back to projects
        </Link>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center">
              <FolderGit2 className="w-5 h-5 text-accent" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">{project.name}</h1>
              {project.description && <p className="text-muted text-sm mt-0.5">{project.description}</p>}
            </div>
          </div>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-accent hover:bg-accent-hover text-white font-medium rounded-lg transition disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save
          </button>
        </div>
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

      <div className="space-y-6">
        {SECTIONS.map(section => (
          <div key={section.title} className="bg-card border border-border rounded-xl">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-sm">{section.title}</h2>
                <p className="text-xs text-muted">{section.description}</p>
              </div>
              {section.testType && (
                <button
                  onClick={() => handleTest(section.testType!)}
                  disabled={testing[section.testType]}
                  className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-accent/10 text-accent hover:bg-accent/20 rounded-lg transition disabled:opacity-50"
                >
                  {testing[section.testType] ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                  Test
                </button>
              )}
            </div>

            {section.testType && testResults[section.testType] && (
              <div className={`mx-5 mt-4 p-3 rounded-lg text-sm flex items-center gap-2 ${
                testResults[section.testType].success ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'
              }`}>
                {testResults[section.testType].success ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                <span className="font-mono text-xs">{testResults[section.testType].message}</span>
              </div>
            )}

            <div className="p-5 space-y-4">
              {section.fields.map(f => {
                const val = form[f.key] ?? '';
                const isSecret = f.secret;
                const visible = showSecrets[f.key];

                return (
                  <div key={f.key}>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-sm font-medium text-foreground/80">{f.label}</label>
                      {isSecret && (
                        <button
                          onClick={() => setShowSecrets(s => ({ ...s, [f.key]: !s[f.key] }))}
                          className="text-muted hover:text-foreground transition"
                        >
                          {visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      )}
                    </div>
                    {f.textarea ? (
                      <textarea
                        value={String(val)}
                        onChange={e => setForm(prev => ({ ...prev, [f.key]: e.target.value }))}
                        rows={4}
                        className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent/50 font-mono text-sm resize-none"
                        placeholder={f.label}
                      />
                    ) : (
                      <input
                        type={(isSecret && !visible) ? 'password' : (f.type || 'text')}
                        value={String(val)}
                        onChange={e => setForm(prev => ({
                          ...prev,
                          [f.key]: f.type === 'number' ? Number(e.target.value) : e.target.value,
                        }))}
                        className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent/50 text-sm"
                        placeholder={f.label}
                      />
                    )}
                    <p className="text-[11px] text-muted mt-1 font-mono">{f.key}</p>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
