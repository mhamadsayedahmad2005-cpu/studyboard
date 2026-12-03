# StudyBoard

A study-task tracker built with React, Express and PostgreSQL. It is containerized with Docker and deployed on AWS and Kubernetes.

## Architecture

Browser -> nginx (frontend container: serves the React build and proxies /api) -> Express API (backend container, port 4000) -> PostgreSQL (database container with a persistent volume).

## Features

- Sign up and sign in (bcrypt password hashing, JWT in an httpOnly cookie)
- Task list with add, edit, complete, delete, filter and search
- Progress page with per-course statistics

# Auth SPA: React + Express + Postgres

Sign up, sign in, and a protected page. Passwords are hashed with bcrypt, the session is a JWT in an httpOnly cookie, and all SQL is parameterized.

## Run it (local or server)

```bash
cp .env.example .env          # set POSTGRES_PASSWORD and JWT_SECRET (openssl rand -hex 32)
docker compose up -d --build
```

Open http://localhost. The users table is created automatically on first start.

## Deploy on AWS (EC2 + Docker Compose)

1. Launch an Ubuntu or Amazon Linux EC2 instance (t3.small is plenty). Security group: allow 22 from your IP, 80 and 443 from anywhere.
2. Install Docker and the Compose plugin, then copy this project over (git clone or scp).
3. Create `.env` as above and run `docker compose up -d --build`.
4. Point a domain at the instance's Elastic IP.
5. Add HTTPS, then set `COOKIE_SECURE=true` in `.env` and run `docker compose up -d`. The simplest route is an Application Load Balancer with an ACM certificate forwarding to port 80.

### Use RDS instead of the db container

1. Create an RDS Postgres instance. Put its security group behind the EC2 instance's group (allow 5432 only from it).
2. In `.env`, set `PGHOST` to the RDS endpoint and `PGSSL=true`. Use the RDS master user and password as `POSTGRES_USER` and `POSTGRES_PASSWORD`, and create the `POSTGRES_DB` database.
3. Delete the `db` service and the backend's `depends_on` block from `docker-compose.yml`.

## Before real users

- Serve over HTTPS and set `COOKIE_SECURE=true`.
- Keep `.env` out of git and the JWT secret long and random.
- `PGSSL=true` skips certificate verification. For strict checking, load the RDS CA bundle in `backend/src/index.js`.
- Not included: email verification, password reset, and automated tests.

## StudyBoard API (requirement 6)

All task routes need the login cookie. Try them with curl (`-c`/`-b` save and send the cookie):

```bash
curl -c jar.txt -H "Content-Type: application/json" -d '{"email":"me@example.com","password":"password123"}' http://localhost/api/signup
curl -b jar.txt http://localhost/api/me
curl -b jar.txt -H "Content-Type: application/json" -d '{"title":"Finish report","course":"DevOps","priority":"high","due_date":"2026-12-01"}' http://localhost/api/tasks
curl -b jar.txt http://localhost/api/tasks
curl -b jar.txt http://localhost/api/stats
```

| Method | Route | Purpose |
|---|---|---|
| POST | /api/signup, /api/login, /api/logout | Account and session |
| GET | /api/me | Current user |
| GET, POST | /api/tasks | List or create tasks |
| PUT, DELETE | /api/tasks/:id | Update (including done) or delete |
| GET | /api/stats | Totals and per-course progress |
