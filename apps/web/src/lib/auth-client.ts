import { createAuthClient } from 'better-auth/react';
import { API_URL } from './api';

/** Sign up, log in and log out against the Express API, which sets the httpOnly session cookie. */
export const authClient = createAuthClient({ baseURL: API_URL });

/**
 * Goes to log in with a full page load, not router.replace: Next keeps visited routes mounted
 * but hidden, and the previous User's workspace must not survive in the page.
 */
export function goToLogIn() {
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- dropping that state is the point
  window.location.assign('/login');
}
