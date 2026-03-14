'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { loginWithCredentials, loginWithCfxIdentifier } from './actions';

function LoginForm() {
  const searchParams = useSearchParams();
  const error = searchParams.get('error');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [cfxIdentifier, setCfxIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [cfxEnabled, setCfxEnabled] = useState(false);
  const [loginMode, setLoginMode] = useState<'credentials' | 'cfx'>('credentials');

  useEffect(() => {
    fetch('/api/auth/providers')
      .then(res => res.json())
      .then(data => setCfxEnabled(data.cfxEnabled))
      .catch(() => {});
  }, []);

  const handleCredentialLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setLoginError('');

    try {
      const result = await loginWithCredentials(username, password);
      if (result?.error) {
        setLoginError(result.error);
        setLoading(false);
      } else {
        window.location.href = result?.url || '/dashboard';
      }
    } catch {
      window.location.href = '/dashboard';
    }
  };

  const handleCfxLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setLoginError('');

    try {
      const result = await loginWithCfxIdentifier(cfxIdentifier);
      if (result?.error) {
        setLoginError(result.error);
        setLoading(false);
      } else {
        window.location.href = result?.url || '/dashboard';
      }
    } catch {
      window.location.href = '/dashboard';
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        {/* Logo / Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-accent/10 border border-accent/20 mb-4">
            <svg className="w-8 h-8 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-foreground">IgnitionRP CI/CD</h1>
          <p className="text-muted mt-1">Deployment Automation</p>
        </div>

        {/* Error Messages */}
        {(error || loginError) && (
          <div className="mb-4 p-3 rounded-lg bg-danger/10 border border-danger/20 text-danger text-sm">
            {error === 'CredentialsSignin' ? 'Invalid username or password' :
             error === 'OAuthAccountNotLinked' ? 'Your CFX account is not authorized.' :
             error ? 'Authentication error. Please try again.' :
             loginError}
          </div>
        )}

        {/* Mode Switcher - only show when CFX is enabled */}
        {cfxEnabled && (
          <div className="flex bg-card border border-border rounded-lg overflow-hidden mb-4">
            <button
              onClick={() => { setLoginMode('credentials'); setLoginError(''); }}
              className={`flex-1 py-2 text-sm font-medium transition ${
                loginMode === 'credentials'
                  ? 'bg-accent text-white'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              Admin Login
            </button>
            <button
              onClick={() => { setLoginMode('cfx'); setLoginError(''); }}
              className={`flex-1 py-2 text-sm font-medium transition ${
                loginMode === 'cfx'
                  ? 'bg-[#f40552] text-white'
                  : 'text-muted hover:text-foreground'
              }`}
            >
              CFX/FiveM Login
            </button>
          </div>
        )}

        {/* Card */}
        <div className="bg-card border border-border rounded-xl p-6 shadow-xl">
          {loginMode === 'credentials' ? (
            /* Credentials Login */
            <form onSubmit={handleCredentialLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground/80 mb-1.5">
                  Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent/50 focus:border-accent transition"
                  placeholder="admin"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground/80 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-accent/50 focus:border-accent transition"
                  placeholder="••••••••"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-accent hover:bg-accent-hover text-white font-medium rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          ) : (
            /* CFX Identifier Login */
            <form onSubmit={handleCfxLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground/80 mb-1.5">
                  CFX / FiveM Identifier
                </label>
                <input
                  type="text"
                  value={cfxIdentifier}
                  onChange={e => setCfxIdentifier(e.target.value)}
                  className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-[#f40552]/50 focus:border-[#f40552] transition"
                  placeholder="e.g., fivem:12345"
                  required
                />
                <p className="text-xs text-muted mt-1.5">Enter the CFX identifier provided by your admin</p>
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-[#f40552] hover:bg-[#d6044a] text-white font-medium rounded-lg transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                </svg>
                {loading ? 'Signing in...' : 'Sign in with CFX'}
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-xs text-muted mt-6">
          {loginMode === 'credentials' ? 'Default admin credentials: admin / admin' : 'Your CFX identifier must be added to the allowlist by an admin'}
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-muted">Loading...</div>
      </div>
    }>
      <LoginForm />
    </Suspense>
  );
}
