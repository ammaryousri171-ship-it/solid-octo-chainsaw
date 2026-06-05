# WorkLink — Product Requirements Document

## Overview
WorkLink is a modern, professional SaaS mobile & web application that connects **clients** with **workers/contractors** across multiple trade industries (construction, plumbing, electrical, carpentry, HVAC, landscaping, etc.). It supports a full marketplace workflow: discovery, job posting, bidding, booking, payments, chat, and reviews, with an admin dashboard for oversight.

- **Frontend:** Expo (React Native, expo-router) — mobile + web
- **Backend:** FastAPI + MongoDB (motor)
- **Auth:** JWT (bcrypt password hashing), roles: `client`, `worker`, `admin`
- **i18n:** English (LTR), Arabic (RTL), Urdu (RTL)

## User Roles
- **Client** — posts jobs, books workers, pays, leaves reviews, chats.
- **Worker** — sets profile (skills/rate/city), bids on jobs, accepts bookings, chats.
- **Admin** — views platform stats and all users.

## Core Features (MVP — Implemented & Tested)
1. **Auth** — Register/login with role selection; JWT persisted on device; `/auth/me` profile fetch/update.
2. **Multi-language** — EN/AR/UR with RTL support; language chosen at landing and switchable in profile.
3. **Categories & Worker discovery** — 13 trade categories; search/filter workers by category, city, rating, keyword.
4. **Worker profiles** — bio, skills, experience, hourly rate, availability, ratings & reviews.
5. **Jobs & Bidding** — Clients post jobs; workers place bids; client accepts a bid → booking auto-created (idempotent — a job can only be accepted once).
6. **Bookings & Scheduling** — Direct bookings from a worker profile or via accepted bids; status lifecycle (pending → accepted → in_progress → completed).
7. **Payments (SIMULATED)** — Multiple methods (card, Stripe, PayPal, Apple/Google Pay, bank transfer); marks booking paid. **No real Stripe/PayPal charge is made — payment is simulated server-side.** Ownership enforced (only the booking's client/admin can pay).
8. **Reviews & Ratings** — Clients rate/review workers after completion; worker `rating_avg`/`rating_count` recomputed.
9. **Real-time Chat** — REST message history + conversations list + WebSocket (`/api/ws/chat`) for live messaging between client and worker.
10. **AI Worker Recommendations** — `/api/ai/recommend-workers` uses Emergent LLM (Claude Sonnet) to rank top workers for a job; gracefully falls back to rating-based ranking on error/budget.
11. **Admin Dashboard** — Platform stats (users, workers, clients, jobs, bookings, revenue) and user list.

## Key API Endpoints
- `POST /api/auth/register`, `POST /api/auth/login`, `GET/PUT /api/auth/me`
- `GET /api/categories`, `GET /api/workers`, `GET /api/workers/{id}`
- `POST /api/jobs`, `GET /api/jobs`, `GET /api/jobs/{id}`, `POST /api/jobs/{id}/bid`, `POST /api/jobs/{id}/accept-bid/{bid_id}`, `POST /api/jobs/{id}/status`
- `POST /api/bookings`, `GET /api/bookings`, `POST /api/bookings/{id}/status`
- `POST /api/reviews`, `GET /api/reviews/{worker_id}`
- `GET /api/conversations`, `GET /api/messages/{other}`, `POST /api/messages`, WS `/api/ws/chat`
- `POST /api/ai/recommend-workers`
- `POST /api/payments`, `GET /api/payments`, `GET /api/invoices/{booking_id}`
- `GET /api/admin/stats`, `GET /api/admin/users`

## Data Model (MongoDB)
- `users` — { id, email, hashed_password, full_name, role, phone, language, avatar, rating_avg, rating_count, worker_profile{category,skills,experience_years,bio,hourly_rate,city,available,...} }
- `jobs` — { id, client_id, title, description, category, budget, city, status, assigned_worker_id, bids_count }
- `bids` — { id, job_id, worker_id, amount, message, estimated_days, status }
- `bookings` — { id, client_id, worker_id, job_id, job_title, amount, status, payment_status, scheduled_date }
- `reviews` — { id, worker_id, client_id, booking_id, rating, comment }
- `messages` — { id, conversation_id, sender_id, recipient_id, content, type }
- `payments` — { id, booking_id, client_id, amount, method, status, transaction_ref }

## Testing Status
- Backend: 54/54 pytest cases passing (`/app/backend/tests/`).
- Frontend: full E2E pass — all role flows, navigation, modal flows (booking/bid/payment/review) verified on 390x844 mobile viewport.

## Known Limitations / Notes
- **Payments are simulated** — no real money is moved. Real Stripe/PayPal integration pending.
- **AI ranking** falls back to rating-based ordering when the Emergent LLM budget is exhausted (top up via Profile → Universal Key → Add Balance).

## Backlog / Future
- Real Stripe & PayPal checkout (live charges, webhooks).
- Voice/Video calls (requires native build — won't work in Expo Go).
- Regional payment methods (STC Pay, Mada).
- GPS live tracking of workers.

## Seeded Test Credentials
See `/app/memory/test_credentials.md` (admin/client/8 demo workers).
