'use client';

import { useEffect, useState } from 'react';
import {
  Settings as SettingsIcon,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
} from 'lucide-react';

interface Setting {
  key: string;
  value: string;
  category: string;
  description: string;
  is_secret: number;
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<Setting[]>([]);
  const [editedValues, setEditedValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});

  useEffect(() => {
    fetch('/api/settings')
      .then(res => res.json())
      .then(data => {
        setSettings(data.settings || []);
        const values: Record<string, string> = {};
        for (const s of data.settings || []) {
          values[s.key] = s.value;
        }
        setEditedValues(values);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);

    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: editedValues }),
      });

      if (res.ok) {
        setMessage({ type: 'success', text: 'Settings saved successfully' });
      } else {
        const data = await res.json();
        setMessage({ type: 'error', text: data.error || 'Failed to save' });
      }
    } catch {
      setMessage({ type: 'error', text: 'Network error' });
    }

    setSaving(false);
    setTimeout(() => setMessage(null), 3000);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-muted" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto fade-in">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Settings</h1>
          <p className="text-muted mt-1">Global application settings. Repository and server settings are configured per-project.</p>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-4 py-2 bg-accent hover:bg-accent-hover text-white font-medium rounded-lg transition disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Settings
        </button>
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

      <div className="bg-card border border-border rounded-xl">
        <div className="px-5 py-4 border-b border-border flex items-center gap-3">
          <SettingsIcon className="w-4 h-4 text-accent" />
          <div>
            <h2 className="font-semibold text-sm">General</h2>
            <p className="text-xs text-muted">Application-wide settings</p>
          </div>
        </div>

        <div className="p-5 space-y-4">
          {settings.map(s => {
            const isSecret = s.is_secret === 1;
            const visible = showSecrets[s.key];

            return (
              <div key={s.key}>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-medium text-foreground/80">
                    {s.description || s.key}
                  </label>
                  {isSecret && (
                    <button
                      onClick={() => setShowSecrets({ ...showSecrets, [s.key]: !visible })}
                      className="text-muted hover:text-foreground transition"
                    >
                      {visible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  )}
                </div>
                <input
                  type={isSecret && !visible ? 'password' : 'text'}
                  value={editedValues[s.key] || ''}
                  onChange={e => setEditedValues({ ...editedValues, [s.key]: e.target.value })}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent/50 transition text-sm"
                  placeholder={s.description}
                />
                <p className="text-[11px] text-muted mt-1 font-mono">{s.key}</p>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-6 p-4 bg-card border border-border rounded-xl text-sm text-muted">
        <p>
          <strong className="text-foreground">Note:</strong> Repository connections (Gogs), development server SSH, and production server SSH settings have moved to individual <strong className="text-foreground">Project</strong> configurations.
          Go to <a href="/projects" className="text-accent hover:text-accent-hover underline">Projects</a> to configure them.
        </p>
      </div>
    </div>
  );
}
