import { Client, ConnectConfig } from 'ssh2';
import type { Project } from '@/lib/db';

export interface SSHResult {
  code: number;
  stdout: string;
  stderr: string;
}

/** Minimal SSH host info – a subset of Project fields for one target. */
export interface SSHHostConfig {
  host: string;
  port: number;
  username: string;
  password: string;
  private_key: string;
  repo_path: string;
}

/** Extract SSH host config from a project for a given target. */
export function hostConfigFromProject(project: Project, target: 'dev' | 'prod'): SSHHostConfig {
  if (target === 'dev') {
    return {
      host: project.dev_host,
      port: project.dev_port,
      username: project.dev_username,
      password: project.dev_password,
      private_key: project.dev_private_key,
      repo_path: project.dev_repo_path,
    };
  }
  return {
    host: project.prod_host,
    port: project.prod_port,
    username: project.prod_username,
    password: project.prod_password,
    private_key: project.prod_private_key,
    repo_path: project.prod_repo_path,
  };
}

function buildConnectConfig(hc: SSHHostConfig, label: string): ConnectConfig {
  if (!hc.host || !hc.username) {
    throw new Error(`SSH configuration for ${label} host is incomplete. Please configure in project settings.`);
  }

  const config: ConnectConfig = {
    host: hc.host,
    port: hc.port || 22,
    username: hc.username,
    readyTimeout: 30000,
  };

  if (hc.private_key) {
    config.privateKey = hc.private_key;
  } else if (hc.password) {
    config.password = hc.password;
  } else {
    throw new Error(`No authentication method configured for ${label} host. Set password or private key in project settings.`);
  }

  return config;
}

export function executeSSH(hc: SSHHostConfig, command: string, label = 'remote'): Promise<SSHResult> {
  return new Promise((resolve, reject) => {
    const config = buildConnectConfig(hc, label);
    const conn = new Client();

    conn.on('ready', () => {
      let stdout = '';
      let stderr = '';

      conn.exec(command, (err, stream) => {
        if (err) {
          conn.end();
          return reject(err);
        }

        stream.on('close', (code: number) => {
          conn.end();
          resolve({ code: code ?? 0, stdout, stderr });
        });

        stream.on('data', (data: Buffer) => {
          stdout += data.toString();
        });

        stream.stderr.on('data', (data: Buffer) => {
          stderr += data.toString();
        });
      });
    });

    conn.on('error', (err) => {
      reject(new Error(`SSH connection to ${label} failed: ${err.message}`));
    });

    conn.connect(config);
  });
}

export async function testSSHConnection(hc: SSHHostConfig, label = 'remote'): Promise<{ success: boolean; message: string }> {
  try {
    const result = await executeSSH(hc, 'echo "Connection successful" && whoami && hostname', label);
    return {
      success: result.code === 0,
      message: result.stdout.trim() || result.stderr.trim(),
    };
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

export async function gitCommitAndPush(
  hc: SSHHostConfig,
  commitMessage: string,
  branch: string,
  authorName?: string,
  authorEmail?: string
): Promise<SSHResult> {
  if (!hc.repo_path) {
    throw new Error('Development repository path not configured in project settings.');
  }

  const commands: string[] = [
    `cd "${hc.repo_path}"`,
  ];

  // Set git identity so commits don't fail on unconfigured servers
  if (authorName) {
    commands.push(`git config user.name "${authorName.replace(/"/g, '\\"')}"`);
  }
  if (authorEmail) {
    commands.push(`git config user.email "${authorEmail.replace(/"/g, '\\"')}"`);
  }

  commands.push(
    `git checkout ${branch}`,
    `git add -A`,
    `git status`,
    `git commit -m "${commitMessage.replace(/"/g, '\\"')}"`,
    `git push origin ${branch}`,
  );

  return executeSSH(hc, commands.join(' && '), 'dev');
}

export async function gitPullProduction(
  hc: SSHHostConfig,
  branch: string
): Promise<SSHResult> {
  if (!hc.repo_path) {
    throw new Error('Production repository path not configured in project settings.');
  }

  const commands = [
    `cd "${hc.repo_path}"`,
    `git fetch origin`,
    `git checkout ${branch}`,
    `git pull origin ${branch}`,
  ].join(' && ');

  return executeSSH(hc, commands, 'prod');
}

export async function getGitStatus(hc: SSHHostConfig, label = 'remote'): Promise<SSHResult> {
  if (!hc.repo_path) {
    throw new Error(`${label} repository path not configured in project settings.`);
  }

  const commands = [
    `cd "${hc.repo_path}"`,
    `echo "=== Branch ==="`,
    `git branch --show-current`,
    `echo "=== Status ==="`,
    `git status --short`,
    `echo "=== Last 5 Commits ==="`,
    `git log --oneline -5`,
  ].join(' && ');

  return executeSSH(hc, commands, label);
}
