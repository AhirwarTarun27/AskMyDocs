'use client';

import { useState } from 'react';
import { authClient, goToLogIn } from '@/lib/auth-client';

/**
 * Shown only with a session, and only in the (app) layout, so other pages make no session request.
 * Log out deletes the session on the API, then goes to log in.
 */
export function LogOutButton() {
  const { data: session } = authClient.useSession();
  const [failed, setFailed] = useState(false);
  if (!session) return null;

  async function logOut() {
    const { error } = await authClient.signOut();
    if (error) return setFailed(true);
    goToLogIn();
  }

  return (
    <>
      {failed && <span className="text-sm text-redline">Log out failed. Try again.</span>}
      <button
        type="button"
        onClick={logOut}
        className="rounded border border-graphite px-3 py-1.5 text-sm hover:bg-surface"
      >
        Log out
      </button>
    </>
  );
}
