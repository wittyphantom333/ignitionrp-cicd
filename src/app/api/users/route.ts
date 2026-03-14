import { auth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';
import { hashSync } from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';

export async function GET() {
  const session = await auth();
  if (!session || session.user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const users = db.prepare(
    'SELECT id, username, display_name, role, cfx_id, cfx_name, avatar_url, is_active, created_at FROM users ORDER BY created_at DESC'
  ).all();

  const allowedCfx = db.prepare(
    'SELECT * FROM allowed_cfx_users ORDER BY created_at DESC'
  ).all();

  return NextResponse.json({ users, allowedCfx });
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session || session.user.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const { action } = body as { action: string };

  if (action === 'create_user') {
    const { username, password, display_name, role } = body as {
      username: string;
      password: string;
      display_name: string;
      role: string;
    };

    if (!username || !password || !display_name) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existing) {
      return NextResponse.json({ error: 'Username already exists' }, { status: 409 });
    }

    const id = uuidv4();
    const hash = hashSync(password, 12);
    db.prepare(
      'INSERT INTO users (id, username, password_hash, display_name, role) VALUES (?, ?, ?, ?, ?)'
    ).run(id, username, hash, display_name, role || 'user');

    return NextResponse.json({ success: true, id }, { status: 201 });
  }

  if (action === 'update_user') {
    const { id, display_name, role, is_active, password } = body as {
      id: string;
      display_name?: string;
      role?: string;
      is_active?: number;
      password?: string;
    };

    if (!id) return NextResponse.json({ error: 'User ID required' }, { status: 400 });

    if (display_name) db.prepare("UPDATE users SET display_name = ?, updated_at = datetime('now') WHERE id = ?").run(display_name, id);
    if (role) db.prepare("UPDATE users SET role = ?, updated_at = datetime('now') WHERE id = ?").run(role, id);
    if (is_active !== undefined) db.prepare("UPDATE users SET is_active = ?, updated_at = datetime('now') WHERE id = ?").run(is_active, id);
    if (password) {
      const hash = hashSync(password, 12);
      db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(hash, id);
    }

    return NextResponse.json({ success: true });
  }

  if (action === 'add_cfx_user') {
    const { cfx_identifier, cfx_name, role } = body as {
      cfx_identifier: string;
      cfx_name?: string;
      role: string;
    };

    if (!cfx_identifier) {
      return NextResponse.json({ error: 'CFX identifier required' }, { status: 400 });
    }

    const id = uuidv4();
    db.prepare(
      'INSERT OR REPLACE INTO allowed_cfx_users (id, cfx_identifier, cfx_name, role, added_by) VALUES (?, ?, ?, ?, ?)'
    ).run(id, cfx_identifier, cfx_name || '', role || 'user', session.user.id);

    return NextResponse.json({ success: true, id }, { status: 201 });
  }

  if (action === 'remove_cfx_user') {
    const { cfx_identifier } = body as { cfx_identifier: string };
    db.prepare('DELETE FROM allowed_cfx_users WHERE cfx_identifier = ?').run(cfx_identifier);
    return NextResponse.json({ success: true });
  }

  if (action === 'delete_user') {
    const { id } = body as { id: string };
    if (!id) return NextResponse.json({ error: 'User ID required' }, { status: 400 });

    // Don't allow deleting yourself
    if (id === session.user.id) {
      return NextResponse.json({ error: 'Cannot delete your own account' }, { status: 400 });
    }

    db.prepare('DELETE FROM users WHERE id = ?').run(id);
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
}
