import { createAuthClient } from 'better-auth/react';
import { API_URL } from './api';

/** Sign up, log in and log out against the Express API, which sets the httpOnly session cookie. */
export const authClient = createAuthClient({ baseURL: API_URL });
