'use server';

import { signIn } from '@/lib/auth';

function isRedirectError(error: unknown): boolean {
  return (
    error instanceof Error &&
    'digest' in error &&
    typeof (error as { digest?: string }).digest === 'string' &&
    (error as { digest: string }).digest.includes('NEXT_REDIRECT')
  );
}

export async function loginWithCredentials(username: string, password: string): Promise<{ error?: string; url?: string }> {
  try {
    const result = await signIn('credentials', {
      username,
      password,
      redirect: false,
      redirectTo: '/dashboard',
    });

    const url = typeof result === 'string' ? result : '';

    if (url.includes('error=')) {
      const errorParam = new URL(url, 'http://localhost').searchParams.get('error');
      if (errorParam === 'CredentialsSignin') {
        return { error: 'Invalid username or password' };
      }
      return { error: 'Authentication error. Please try again.' };
    }

    return { url: url || '/dashboard' };
  } catch (error) {
    if (isRedirectError(error)) return { url: '/dashboard' };
    return { error: 'Invalid username or password' };
  }
}

export async function loginWithCfxIdentifier(cfxIdentifier: string): Promise<{ error?: string; url?: string }> {
  try {
    const result = await signIn('cfx-identifier', {
      cfx_identifier: cfxIdentifier,
      redirect: false,
      redirectTo: '/dashboard',
    });

    const url = typeof result === 'string' ? result : '';

    if (url.includes('error=')) {
      return { error: 'CFX identifier not recognized or not authorized' };
    }

    return { url: url || '/dashboard' };
  } catch (error) {
    if (isRedirectError(error)) return { url: '/dashboard' };
    return { error: 'CFX identifier not recognized or not authorized' };
  }
}
