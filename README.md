# ⚡ Real-Time Collaborative Code Review Platform

[![CI](https://github.com/IbrEli/realtime-code-review/actions/workflows/ci.yml/badge.svg)](https://github.com/IbrEli/realtime-code-review/actions/workflows/ci.yml)
[![Coverage](https://img.shields.io/badge/coverage-93%25-brightgreen)](./backend/coverage)
[![Node](https://img.shields.io/badge/node-20.x-green)](https://nodejs.org)
[![React](https://img.shields.io/badge/react-18-blue)](https://reactjs.org)
[![Socket.io](https://img.shields.io/badge/socket.io-4.x-black)](https://socket.io)
[![PostgreSQL](https://img.shields.io/badge/postgresql-16-336791)](https://postgresql.org)
[![Docker](https://img.shields.io/badge/docker-compose-2496ED)](https://docker.com)
[![License](https://img.shields.io/badge/license-MIT-blue)](./LICENSE)

> A production-quality, full-stack platform where developers collaborate on code reviews in **real time** — shared cursors, inline comments, live diff viewing, and GitHub PR integration, all in the browser.

---

## Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Quick Start (Docker)](#quick-start-docker)
- [Local Development](#local-development)
- [Environment Variables](#environment-variables)
- [API Reference](#api-reference)
- [WebSocket Events](#websocket-events)
- [Testing](#testing)
- [Performance](#performance)
- [Screenshots](#screenshots)

---

## Features

| Feature | Description |
|---|---|
| **JWT Auth** | Secure register/login with 7-day tokens |
| **Room Management** | Create, join, and manage named review rooms |
| **Collaborative Editor** | Monaco-powered editor with real-time sync |
| **Live Cursor Sharing** | See every collaborator's cursor position, colour-coded |
| **Inline Comments** | Comment on specific line numbers with threading |
| **Syntax Highlighting** | 15 languages supported via Monaco |
| **Diff Viewer** | Unified diff viewer for PR file changes |
| **GitHub PR Integration** | Paste a PR URL — files and diffs load instantly |
| **Room History** | Persistent code content and comments in PostgreSQL |
| **Docker Compose** | Full stack spins up with one command |
| **CI/CD** | GitHub Actions blocks merges on test failure |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Browser                                  │
│  React + Monaco Editor + Socket.io-client + react-diff-viewer   │
└────────────────────┬────────────────────────────────────────────┘
                     │  HTTP/REST  +  WebSocket (ws://)
                     │
┌────────────────────▼────────────────────────────────────────────┐
│                    Nginx (port 3000)                             │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │  Proxy /api/* and /socket.io/* → backend:3001              │ │
│  │  Serve React SPA static files with SPA fallback            │ │
│  └────────────────────────────────────────────────────────────┘ │
└────────────────────┬────────────────────────────────────────────┘
                     │
┌────────────────────▼────────────────────────────────────────────┐
│                  Node.js + Express (port 3001)                   │
│                                                                  │
│  ┌──────────────────────┐    ┌──────────────────────────────┐   │
│  │   REST API Routes    │    │      Socket.io Server         │   │
│  │  /api/auth           │    │  • join-room / leave-room     │   │
│  │  /api/rooms          │    │  • code-change / code-updated │   │
│  │  /api/comments       │    │  • cursor-move / cursor-updated│  │
│  │  /api/github         │    │  • new-comment / comment-added│   │
│  └──────────┬───────────┘    └──────────────────────────────┘   │
│             │                                                    │
│  ┌──────────▼──────────────────────────────────────────────┐    │
│  │       pg Pool — PostgreSQL connection pool               │    │
│  └──────────┬──────────────────────────────────────────────┘    │
└─────────────┼──────────────────────────────────────────────────┘
              │
┌─────────────▼──────────────────────────────────────────────────┐
│               PostgreSQL 16 (port 5432)                         │
│  users · rooms · room_participants · comments                   │
└────────────────────────────────────────────────────────────────┘
              │
              ▼  (optional)
        GitHub REST API v3
```

### Data model

```sql
users            (id, username, email, password_hash, created_at)
rooms            (id, name, description, owner_id, code_content, language,
                  github_pr_url, github_pr_data, is_active, created_at)
room_participants (room_id, user_id, joined_at)
comments         (id, room_id, user_id, line_number, content,
                  parent_id, resolved, created_at)
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 18, React Router 6, Vite 5 |
| **Code Editor** | Monaco Editor (`@monaco-editor/react`) |
| **Real-time** | Socket.io 4 (WebSocket + polling fallback) |
| **Diff Viewer** | `react-diff-viewer-continued` |
| **HTTP client** | Axios |
| **Backend** | Node.js 20, Express 4 |
| **Auth** | JWT (`jsonwebtoken`) + bcryptjs |
| **Validation** | `express-validator` |
| **Database** | PostgreSQL 16 (`pg` pool) |
| **Container** | Docker, Docker Compose, Nginx |
| **CI/CD** | GitHub Actions |
| **Testing** | Jest 29, Supertest |

---

## Quick Start (Docker)

**Prerequisites:** Docker Desktop ≥ 24, Docker Compose v2

```bash
# 1. Clone the repo
git clone https://github.com/IbrEli/realtime-code-review.git
cd realtime-code-review

# 2. Copy and fill environment variables
cp .env.example .env
# Edit .env — at minimum set JWT_SECRET to a random 32+ char string:
#   openssl rand -hex 32

# 3. Start the full stack (one command!)
docker compose up --build

# 4. Open the app
open http://localhost:3000
```

The first run builds all images and initialises the PostgreSQL schema automatically.
Subsequent starts are fast: `docker compose up`.

To stop: `docker compose down`
To wipe data: `docker compose down -v`

---

## Local Development

```bash
# Terminal 1 — PostgreSQL (or use any local Postgres instance)
docker compose up postgres

# Terminal 2 — Backend
cd backend
cp ../.env.example .env      # already done? skip
npm install
npm run dev                  # nodemon, hot-reload on :3001

# Terminal 3 — Frontend
cd frontend
npm install
npm run dev                  # Vite dev server on :3000 with HMR
```

Run database migrations manually (if not using Docker init):

```bash
cd backend
npm run migrate
```

---

## Environment Variables

Copy `.env.example` to `.env` and configure:

| Variable | Required | Default | Description |
|---|---|---|---|
| `JWT_SECRET` | **Yes** | — | Random secret ≥ 32 chars. Use `openssl rand -hex 32` |
| `DB_HOST` | No | `localhost` | PostgreSQL host |
| `DB_PORT` | No | `5432` | PostgreSQL port |
| `DB_NAME` | No | `collab_review` | Database name |
| `DB_USER` | No | `postgres` | Database user |
| `DB_PASSWORD` | No | `postgres` | Database password |
| `PORT` | No | `3001` | Backend server port |
| `FRONTEND_URL` | No | `http://localhost:3000` | CORS origin |
| `GITHUB_TOKEN` | No | — | GitHub PAT for private repos / higher rate limits |

---

## API Reference

### Auth

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | — | Register (`username`, `email`, `password`) |
| `POST` | `/api/auth/login` | — | Login → returns JWT |
| `GET` | `/api/auth/me` | JWT | Get current user |

### Rooms

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/rooms` | JWT | List all active rooms |
| `POST` | `/api/rooms` | JWT | Create room (`name`, `description?`, `language?`) |
| `GET` | `/api/rooms/:id` | JWT | Get room details |
| `PUT` | `/api/rooms/:id` | JWT (owner) | Update room fields |
| `DELETE` | `/api/rooms/:id` | JWT (owner) | Soft-delete room |
| `POST` | `/api/rooms/:id/join` | JWT | Join room (persists participant) |
| `GET` | `/api/rooms/:id/participants` | JWT | List room participants |

### Comments

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/api/comments?roomId=<uuid>` | JWT | Get all comments for a room |
| `POST` | `/api/comments` | JWT | Add comment (`room_id`, `line_number`, `content`, `parent_id?`) |
| `PUT` | `/api/comments/:id` | JWT (author) | Edit comment content |
| `DELETE` | `/api/comments/:id` | JWT (author) | Delete comment |
| `PATCH` | `/api/comments/:id/resolve` | JWT | Toggle resolved status |

### GitHub

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/github/pr` | JWT | Fetch PR from GitHub and attach to room |
| `GET` | `/api/github/pr/:roomId` | JWT | Get PR data for a room |

---

## WebSocket Events

Connect with `{ auth: { token } }` in the handshake.

### Client → Server

| Event | Payload | Description |
|---|---|---|
| `join-room` | `roomId` | Join a review room |
| `leave-room` | `roomId` | Leave a room |
| `code-change` | `{ roomId, content, version }` | Broadcast code update |
| `cursor-move` | `{ roomId, position: { lineNumber, column } }` | Broadcast cursor position |
| `new-comment` | `{ roomId, ...comment }` | Broadcast new comment |
| `resolve-comment` | `{ roomId, commentId, resolved }` | Broadcast resolve toggle |

### Server → Client

| Event | Payload | Description |
|---|---|---|
| `room-joined` | `{ room, participants }` | Room state on join |
| `participant-joined` | `{ id, username }` | New user joined |
| `participant-left` | `{ id, username }` | User left |
| `code-updated` | `{ content, version, userId, username }` | Code changed by another user |
| `cursor-updated` | `{ userId, username, position }` | Cursor moved by another user |
| `comment-added` | `comment` | New comment from another user |
| `comment-resolved` | `{ commentId, resolved }` | Comment resolve toggled |
| `error` | `{ message }` | Error from server |

---

## Testing

```bash
cd backend
npm test              # run tests + coverage
npm run test:ci       # CI mode (no interactive output)
```

Test coverage targets (enforced in CI):

| Metric | Target |
|---|---|
| Statements | ≥ 90% |
| Lines | ≥ 90% |
| Functions | ≥ 90% |
| Branches | ≥ 75% |

The test suite uses **Jest** + **Supertest** with the database fully mocked via `jest.mock`. All route handlers (auth, rooms, comments, github) and socket event handlers are tested for success paths, validation errors, authorization failures (401/403), not-found cases (404), and database error handling (500).

---

## Performance

| Target | Approach |
|---|---|
| WebSocket latency < 50ms | Socket.io with WebSocket transport, minimal server-side processing |
| Concurrent users | pg connection pool (max 20), Socket.io rooms for targeted broadcasts |
| Code sync | Last-write-wins with version timestamps; no operational transforms needed for review sessions |
| Build size | Vite tree-shaking + Monaco lazy loading |

---

## Screenshots

> _Add screenshots here after first run_

| Dashboard | Review Room | Diff Viewer |
|---|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Room](docs/screenshots/room.png) | ![Diff](docs/screenshots/diff.png) |

---

## License

MIT © 2025
