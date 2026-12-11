import { z } from 'zod';

/** Base URL of the Express API. The browser calls it directly (ADR 0010); inlined at build time. Empty counts as unset. */
export const API_URL = z.url().parse(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000');

/** Shown when a request to the API gets no answer at all. */
export const apiUnreachable = "Can't reach the API. Check that it is running.";
