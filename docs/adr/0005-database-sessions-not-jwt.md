# Login uses database sessions, not JWTs

Better Auth stores Users and sessions in our Postgres and gives the browser an httpOnly cookie holding a random session id; Express looks the session up on every request. Deleting the session row (log out, delete account) ends access at once, which "when I delete something, I expect it to be gone" needs. A JWT cannot be revoked before it expires without a database blocklist, and its main benefit, skipping the database lookup, buys nothing when every request reads the User's data anyway. There is no email verification, so reviewers can sign up instantly.

## Consequences

- The web app and the API must be on the same site for the cookie to work, so they share one domain (ADR 0010).
