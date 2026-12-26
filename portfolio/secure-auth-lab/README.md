# Secure Auth Lab

An original authentication and authorization practice app using TypeScript (Node.js 24 native type stripping), SQLite, and a browser frontend. It demonstrates server-side identity handling using safe defaults rather than storing login tokens in local storage.

## Start

```sh
npm start
npm test
```

Open http://127.0.0.1:3002. Register with fictional data, sign in, then test the admin endpoint as a regular member.

## Features
- Salted scrypt password hashing and timing-safe digest comparison.
- Opaque session tokens (only SHA-256 digests persisted), one-hour session expiration.
- SameSite=Strict, HttpOnly session cookie, and CSRF protection on signed-in mutations.
- Server-controlled roles and protected admin API, member-only self-registration.
- Basic per-IP route throttling for registration and login.
- Integration and domain tests.

## Routes
| Method | Path | Purpose |
|---|---|---|
| POST | /api/register | Create member |
| POST | /api/login | Authenticate and set session cookies |
| GET | /api/me | Retrieve public identity |
| GET | /api/admin/users | Admin-only account list |
| POST | /api/logout | Revoke session with CSRF token |

## Important limitations

This is an educational local-only demo, **not production authentication software**. It runs over localhost HTTP; production requires HTTPS and Secure cookies, stronger distributed throttling and audit logs, async password hashing/worker pools, account recovery, email ownership verification, MFA, session management, security testing and privacy controls. The administrative role is intentionally not provisioned automatically. Never use real credentials.

## Interview practice
1. Introduce a dedicated administrator provisioning process with audit events.
2. Add tests for multiple concurrent sessions, revocation and session renewal.
3. Migrate to asynchronous password hashing and explain request thread blocking.
4. Design password reset with one-time hashed tokens and expiry.
5. Explain why cookie attributes, CSRF protection, and XSS prevention are distinct controls.

AI-assisted practice; understand, test, and extend the implementation before discussing it with employers.
