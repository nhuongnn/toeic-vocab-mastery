import type { NextRequest } from 'next/server';
import { ADMIN_EMAIL } from '@/lib/ai/system-ai-settings';
import { supabaseAdmin } from '@/lib/supabase';

/** The user behind the token. The ids other AI routes take from the body can be made up. */
export async function readUser(request: NextRequest) {
  const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token || !supabaseAdmin) return null;
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  return error ? null : data.user;
}

/** Whoever runs the site. Only their phone may add captions, because every learner reads them. */
export async function isOwner(request: NextRequest): Promise<boolean> {
  const user = await readUser(request);
  return Boolean(user?.email_confirmed_at) && user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
}
