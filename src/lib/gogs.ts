import type { Project } from '@/lib/db';

/** Minimal Gogs config extracted from a Project */
export interface GogsConfig {
  url: string;
  token: string;
  owner: string;
  repo: string;
  base_branch: string;
  dev_branch: string;
}

export function gogsConfigFromProject(project: Project): GogsConfig {
  return {
    url: project.gogs_url,
    token: project.gogs_token,
    owner: project.gogs_owner,
    repo: project.gogs_repo,
    base_branch: project.gogs_base_branch,
    dev_branch: project.gogs_dev_branch,
  };
}

interface GogsAPIResponse {
  ok: boolean;
  data?: unknown;
  error?: string;
}

async function gogsAPI(
  gc: GogsConfig,
  method: string,
  endpoint: string,
  body?: Record<string, unknown>
): Promise<GogsAPIResponse> {
  if (!gc.url || !gc.token) {
    return { ok: false, error: 'Gogs URL or API token not configured. Please set in project settings.' };
  }

  const url = `${gc.url.replace(/\/$/, '')}/api/v1${endpoint}`;

  try {
    const options: RequestInit = {
      method,
      headers: {
        'Authorization': `token ${gc.token}`,
        'Content-Type': 'application/json',
      },
    };

    if (body && (method === 'POST' || method === 'PATCH' || method === 'PUT')) {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);
    const data = await response.json().catch(() => null);

    if (!response.ok) {
      return {
        ok: false,
        error: `Gogs API error (${response.status}): ${data?.message || response.statusText}`,
      };
    }

    return { ok: true, data };
  } catch (error) {
    return {
      ok: false,
      error: `Gogs API request failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
    };
  }
}

export async function testGogsConnection(gc: GogsConfig): Promise<{ success: boolean; message: string }> {
  const result = await gogsAPI(gc, 'GET', '/user');
  if (result.ok) {
    const user = result.data as { login: string; full_name: string };
    return {
      success: true,
      message: `Connected as ${user.full_name || user.login}`,
    };
  }
  return { success: false, message: result.error || 'Unknown error' };
}

export interface GogsPullRequest {
  id: number;
  number: number;
  title: string;
  body: string;
  state: string;
  html_url: string;
  user: { login: string; full_name: string; avatar_url: string };
  head: { label: string; ref: string };
  base: { label: string; ref: string };
  created_at: string;
  updated_at: string;
  merged: boolean;
  mergeable: boolean;
}

export async function createPullRequest(
  gc: GogsConfig,
  title: string,
  body: string,
  headBranch?: string,
  baseBranch?: string
): Promise<{ ok: boolean; pr?: GogsPullRequest; error?: string }> {
  const head = headBranch || gc.dev_branch;
  const base = baseBranch || gc.base_branch;

  if (!gc.owner || !gc.repo) {
    return { ok: false, error: 'Repository owner/name not configured in project.' };
  }

  const result = await gogsAPI(gc, 'POST', `/repos/${gc.owner}/${gc.repo}/pulls`, {
    title,
    body,
    head,
    base,
  });

  if (result.ok) {
    return { ok: true, pr: result.data as GogsPullRequest };
  }

  return { ok: false, error: result.error };
}

export async function listPullRequests(
  gc: GogsConfig,
  state: 'open' | 'closed' | 'all' = 'open'
): Promise<{ ok: boolean; prs?: GogsPullRequest[]; error?: string }> {
  if (!gc.owner || !gc.repo) {
    return { ok: false, error: 'Repository owner/name not configured in project.' };
  }

  const result = await gogsAPI(gc, 'GET', `/repos/${gc.owner}/${gc.repo}/pulls?state=${state}`);

  if (result.ok) {
    return { ok: true, prs: (result.data || []) as GogsPullRequest[] };
  }

  return { ok: false, error: result.error };
}

export async function getPullRequest(
  gc: GogsConfig,
  number: number
): Promise<{ ok: boolean; pr?: GogsPullRequest; error?: string }> {
  if (!gc.owner || !gc.repo) {
    return { ok: false, error: 'Repository owner/name not configured in project.' };
  }

  const result = await gogsAPI(gc, 'GET', `/repos/${gc.owner}/${gc.repo}/pulls/${number}`);

  if (result.ok) {
    return { ok: true, pr: result.data as GogsPullRequest };
  }

  return { ok: false, error: result.error };
}

export async function mergePullRequest(
  gc: GogsConfig,
  number: number,
  mergeMethod: 'merge' | 'squash' | 'rebase' = 'merge'
): Promise<{ ok: boolean; error?: string }> {
  if (!gc.owner || !gc.repo) {
    return { ok: false, error: 'Repository owner/name not configured in project.' };
  }

  const result = await gogsAPI(gc, 'POST', `/repos/${gc.owner}/${gc.repo}/pulls/${number}/merge`, {
    Do: mergeMethod,
  });

  if (result.ok) {
    return { ok: true };
  }

  return { ok: false, error: result.error };
}

export async function getRepoBranches(gc: GogsConfig): Promise<{ ok: boolean; branches?: string[]; error?: string }> {
  if (!gc.owner || !gc.repo) {
    return { ok: false, error: 'Repository owner/name not configured in project.' };
  }

  const result = await gogsAPI(gc, 'GET', `/repos/${gc.owner}/${gc.repo}/branches`);

  if (result.ok) {
    const branches = (result.data as { name: string }[]).map(b => b.name);
    return { ok: true, branches };
  }

  return { ok: false, error: result.error };
}

export async function getRepoInfo(gc: GogsConfig): Promise<{ ok: boolean; data?: Record<string, unknown>; error?: string }> {
  if (!gc.owner || !gc.repo) {
    return { ok: false, error: 'Repository owner/name not configured in project.' };
  }

  const result = await gogsAPI(gc, 'GET', `/repos/${gc.owner}/${gc.repo}`);

  if (result.ok) {
    return { ok: true, data: result.data as Record<string, unknown> };
  }

  return { ok: false, error: result.error };
}
