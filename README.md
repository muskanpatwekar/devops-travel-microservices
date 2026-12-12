# Wayfarer - travel destination microservices (Node.js)

Application code only. No Dockerfiles, Terraform, Prometheus or Grafana config.

## Layout

| Folder | Port | Role | Schema |
|---|---|---|---|
| `frontend` | 3000 | Serves the web UI and forwards `/api/*` to the backend services | none |
| `backend/auth-service` | 3001 | Register, login, JWT | `auth` |
| `backend/destination-service` | 3002 | List, search, destination details | `destinations` |
| `backend/booking-service` | 3003 | Create, list, cancel bookings (calls destination-service for price) | `bookings` |
| `backend/review-service` | 3004 | Reviews and average rating | `reviews` |
| `backend/wishlist-service` | 3005 | Saved destinations | `wishlist` |
| `database/init.sql` | 5432 | One Postgres database `travel`, five schemas, seed data | all |

## Run locally

Needs Node 18+ and PostgreSQL.

```bash
createdb travel
psql travel -f database/init.sql

npm install              # installs concurrently (root only)
npm run install:all      # npm install in every service
npm run dev              # starts all 6 processes
```

Open http://localhost:3000.

## Environment variables

Every variable has a local default, so you only set these when deploying.

| Variable | Used by | Default |
|---|---|---|
| `PORT` | all | service port above |
| `DATABASE_URL` | all backend services | `postgres://postgres:postgres@localhost:5432/travel` |
| `JWT_SECRET` | auth, booking, review, wishlist | `dev-secret-change-me` (must be identical in all four) |
| `DESTINATION_SERVICE_URL` | booking-service, frontend | `http://localhost:3002` |
| `AUTH_SERVICE_URL`, `BOOKING_SERVICE_URL`, `REVIEW_SERVICE_URL`, `WISHLIST_SERVICE_URL` | frontend | `http://localhost:300x` |

## API

- auth: `POST /register`, `POST /login`, `GET /me`
- destination: `GET /?q=&category=`, `GET /categories`, `GET /:id`
- booking (JWT): `POST /`, `GET /my`, `PATCH /:id/cancel`
- review: `GET /destination/:id`, `POST /` (JWT)
- wishlist (JWT): `GET /`, `POST /:destinationId`, `DELETE /:destinationId`
- every service: `GET /health`

Through the frontend these are reachable as `/api/auth/...`, `/api/destinations/...`, `/api/bookings/...`, `/api/reviews/...`, `/api/wishlist/...`.

## Notes for your DevOps work

- Each service sets its own `search_path`, so it only touches its schema. For stricter isolation, create one database user per schema and give each service its own `DATABASE_URL`.
- There are no cross-schema foreign keys on purpose. Services refer to each other by id.
- Services are stateless. Run `database/init.sql` once as a separate step, not from the services.
- Each service exposes `/health` for load balancer and Kubernetes probes. A `/metrics` endpoint (for example with `prom-client`) is left for you to add.
