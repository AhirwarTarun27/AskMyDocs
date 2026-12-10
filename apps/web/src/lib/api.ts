/** Base URL of the Express API. The browser calls it directly (ADR 0010); inlined at build time. */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
