import { error, redirect } from '@sveltejs/kit';

import type { RequestHandler } from './$types';

import { resolve } from '$app/paths';
import { db } from '#lib/db/index.ts';
import { lucia } from '#lib/server/auth.ts';
import { ACCOUNTS, isDemoAccount } from '#lib/server/demo/accounts.ts';
import { isPublicDemo, isReadOnlyDemo } from '#lib/server/demo/mode.ts';
import { createSession } from '#lib/server/utils/auth.ts';

/*
 * The demo's front door: signs the visitor in as a demo account, Maya unless
 * `?as=` names another, and opens the map. Also used by the account switcher.
 */
export const GET: RequestHandler = async ({ url, cookies, locals }) => {
  if (!isPublicDemo()) error(404, 'Halaman tidak ditemukan');

  const key = url.searchParams.get('as') ?? 'maya';
  if (!isDemoAccount(key) || (isReadOnlyDemo() && key !== 'maya')) {
    error(404, 'Akun demonstrasi tidak tersedia');
  }

  const user = await db
    .selectFrom('user')
    .select('id')
    .where('username', '=', ACCOUNTS[key].username)
    .executeTakeFirst();
  if (!user) {
    error(404, `${ACCOUNTS[key].displayName} was deleted in this demo`);
  }

  if (locals.session && isReadOnlyDemo() && locals.user?.id === user.id) {
    redirect(303, resolve('/'));
  }
  if (locals.session) await lucia.invalidateSession(locals.session.id);
  await createSession(lucia, user.id, cookies);
  redirect(303, resolve('/'));
};
