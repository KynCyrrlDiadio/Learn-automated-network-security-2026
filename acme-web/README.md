# Mock up attack surface

A small but real business web app, built on purpose to be **attacked and defended** in an isolated lab.

If you stumbled on this: it is not a real company. It is a practice target. The idea is to build
something that looks and behaves like a normal customer-facing business site, put it behind a
firewall in a private lab network, attack it, watch what the attack looks like in the logs, and
then harden it. Build → attack → detect → fix, repeated.

## What it is

- **Public side:** a marketing page with a lead (contact) form.
- **Staff side:** a login and a back office with an overview, a leads pipeline and customer records.

That is the "attack surface": every form, login, cookie and database query here is something an
attacker can poke at, so each one is a place to learn how to defend.

## Defences already in place (and why)

| Defence | Why it is there |
| --- | --- |
| Input validation (zod) on every form | Never trust what the browser sends |
| Honeypot field + rate limit on the lead form | Slows down bots and spam |
| Rate limit on login, per IP and per account | Slows down password guessing |
| Generic login errors | Doesn't reveal which emails have accounts |
| Passwords hashed with bcrypt | A stolen database doesn't hand out passwords |
| Sealed, HttpOnly, SameSite session cookie | Page scripts can't read it; other sites can't ride on it |
| Admin-only delete | Staff get only the access their job needs |

Not built yet: file uploads, security headers / CSP, a reverse proxy, and the deployment to the lab VM.

## Stack

Next.js (App Router) · React · Prisma · PostgreSQL · Redis · iron-session · Tailwind CSS

## Run it locally

You need Node.js, a PostgreSQL database and a Redis server.

1. Create `.env` with your own values: `DATABASE_URL`, `REDIS_URL`, `SESSION_PASSWORD`
   (a long random string), `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
2. Install, set up the database, and start:

```bash
npm install
npx prisma migrate deploy
npx prisma db seed    # creates the admin user from .env
npm run dev
```

## A note on the name

The folder is still called `acme-web` from when this started as a generic placeholder business.

## Use it responsibly

Only attack systems you own or have written permission to test. This app is meant to run inside
an isolated lab network, not on the public internet.
