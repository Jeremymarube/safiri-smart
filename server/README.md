# SafiriSmart API

Flask REST API for SafiriSmart. PostgreSQL is the production database; SQLAlchemy models and Flask-Migrate manage the schema. The frontend communicates with this service through `NEXT_PUBLIC_API_URL`.

## Local setup

Requires Python 3.11+ and a reachable PostgreSQL 16 database.

```bash
cd server
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
cp .env.example .env
```

Set a unique `POSTGRES_PASSWORD`, `SECRET_KEY`, and `JWT_SECRET_KEY` in `.env`. Use separate random secrets of at least 32 characters. Do not commit `.env` or expose these values to the browser.

Start PostgreSQL using your preferred local installation, initialize the schema, and create the first administrator:

```bash
.venv/bin/flask --app wsgi:app db upgrade
.venv/bin/flask --app wsgi:app create-admin
.venv/bin/flask --app wsgi:app run --debug
# Alternatively, run the development server directly:
.venv/bin/python app.py
```

`create-admin` checks that PostgreSQL is reachable and migrations have been applied before prompting. It interactively requests the administrator's full name and email, then requests and confirms a hidden password (12–128 characters). It creates an active account with the existing `admin` role, the highest administrative role; public registration cannot assign that role. The email is normalized and duplicate accounts are rejected. Passwords are hashed before storage and are never printed. Do not pass a password on the command line or put it in `.env`.

The API listens on `http://127.0.0.1:5000`; `GET /` returns service information and `GET /health` checks the API. Remove exact known legacy sample data with `.venv/bin/flask --app wsgi:app remove-sample-data`. This command preserves route records that have user history by archiving and sanitizing them. Add the historical Digital Matatus candidates with `.venv/bin/flask --app wsgi:app import-historical-route-candidates`; these are 2019 records only, are not current-service claims, and remain pending verification. The importer adds no fares, operators, or coordinates.

If sign-in reports that the database is unavailable, check the backend terminal for the database error. A PostgreSQL `password authentication failed` error means the role/password in `DATABASE_URL` do not match PostgreSQL; `pg_isready` only proves that PostgreSQL is listening. Migration errors such as `permission denied for table alembic_version` or `must be owner of table routes` are role/ownership problems, not password failures. PostgreSQL requires the owner of each affected table (or a superuser) to run `ALTER TABLE`; ordinary `GRANT` privileges do not replace table ownership. Run migrations with a migration-capable owner connection, then restore the restricted application `DATABASE_URL`. Keep credentials in the ignored server `.env`; do not put them in shell commands or share them.

In the Next.js project, set `NEXT_PUBLIC_API_URL=http://127.0.0.1:5000`, then restart the dev server. The API URL is public configuration, not a credential. If it is unset, dashboard pages show an API configuration message instead of presenting local sample records as live data.

## Configuration and deployment

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | SQLAlchemy URL, e.g. `postgresql+psycopg://user:password@host:5432/safiri_smart_db` |
| `SECRET_KEY`, `JWT_SECRET_KEY` | Independent, high-entropy server secrets |
| `CORS_ORIGINS` | Comma-separated exact frontend origins; no wildcard when credentials are enabled |
| `COOKIE_SECURE` | Set to `1` behind HTTPS; `.env.example` uses `0` for local HTTP |
| `COOKIE_SAMESITE` | `Lax` by default; cross-site deployments need `None` and secure HTTPS cookies |
| `RATELIMIT_STORAGE_URI` | Defaults to process-local memory; configure shared Redis for multi-worker deployment |

Use HTTPS, a shared rate-limit backend, managed PostgreSQL backups, and a production WSGI server (for example Gunicorn) when deploying. Keep database and secret values server-side. Do not enable Flask debug mode in production.

## Migrations

Apply committed migrations with `flask --app wsgi:app db upgrade`. For a model change, generate a migration using `flask --app wsgi:app db migrate -m "describe change"`, review the generated script, and commit it. The initial migration is in `migrations/versions/`.

## Authentication and permissions

Authentication uses short-lived access and longer-lived refresh JWTs in `HttpOnly` cookies. The frontend must send `credentials: "include"`. Flask-JWT-Extended also issues readable CSRF cookies; every authenticated state-changing request must copy `csrf_access_token` to `X-CSRF-TOKEN`. `POST /api/v1/auth/refresh` uses `csrf_refresh_token`. The client helper in `client/src/services/api.js` handles these headers.

Public registration accepts only `passenger` and `operator`; operator profiles remain pending until an administrator approves them. Admin accounts must be created with the interactive `create-admin` command or by an existing administrator. Roles and account status are re-read from the database for protected requests. Logout revokes the current session server-side.

New and changed route listings require administrator review. Route approval requires a cited source and verification date for the route and every listed stage; fare approval likewise requires a source and date. Changing approved route, stage, or fare details returns that record to pending review. Historical records without verification are not publicly served.

### Google sign-in and password recovery

Google OAuth and password-reset endpoints are not implemented or configured in this backend. The frontend keeps both integrations disabled unless explicitly enabled after the server-side work is deployed; do not enable the client flags against this API as-is.

To enable Google sign-in, configure the Google web OAuth client ID on both the frontend (`NEXT_PUBLIC_GOOGLE_CLIENT_ID`) and backend. Implement `POST /api/v1/auth/google` accepting `{ "credential":"<Google ID token>", "flow":"login|register", "role":"passenger|operator" }` (operator registration also supplies `operator_name` and `license_number`) and returning the same `{"user":{…}}` body and HTTP-only cookies as password login. Verify the token cryptographically using Google's published keys and validate issuer, expiry, audience, and `email_verified`; identify accounts by the verified provider subject, handle email conflicts safely, rate-limit the route, and use the existing `auth_response` session flow. Treat all browser claims as untrusted. Never create or grant an admin account through this public endpoint.

To enable password recovery, configure a server-side transactional email provider and implement:

| Method and path | Request | Required behavior |
| --- | --- | --- |
| `POST /api/v1/auth/password-reset/request` | `{ "email":"user@example.com" }` | Rate-limit requests and always return a generic response that does not reveal whether the account exists. Send a one-time, short-lived reset link only for eligible accounts. Store only a hash of the token. |
| `POST /api/v1/auth/password-reset/confirm` | `{ "token":"…", "password":"at least 12 chars" }` | Atomically validate and consume the token, enforce password policy, update the hash, and revoke existing sessions. |

Build reset URLs with the trusted frontend origin and `/reset-password?token=…`; use HTTPS outside local development and never log reset tokens or email credentials. Set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` or `NEXT_PUBLIC_PASSWORD_RESET_ENABLED=true` only after the corresponding backend endpoint and provider configuration are operational. The browser flags are public UI switches, not security controls.

Successful responses are JSON. Paginated collections use:

```json
{"items": [], "page": 1, "per_page": 25, "total": 0, "pages": 0}
```

Errors use `{"error": "…", "message": "…"}` and may include a `details` field.

## API reference

All application endpoints are prefixed with `/api/v1`.

### Health and authentication

| Method and path | Access | Request / response |
| --- | --- | --- |
| `GET /health` | Public | `{"status":"ok","service":"safiri-smart-api"}` |
| `GET /auth/status` | Public | Reports cookie-auth and CSRF configuration |
| `POST /auth/register` | Public, rate limited | `{ "name":"A User", "email":"user@example.com", "password":"at least 12 chars", "role":"passenger" }`; for operators also provide `operator_name` and `license_number`. Returns `{"user":{…}}` and sets auth cookies. |
| `POST /auth/login` | Public, rate limited | `{ "email":"user@example.com", "password":"…" }`; returns `{"user":{…}}` and sets auth cookies. |
| `POST /auth/logout` | Any active role + CSRF | Revokes the current session and clears cookies. |
| `POST /auth/refresh` | Refresh cookie + refresh CSRF | Rotates the access cookie and returns the user. |
| `GET /auth/me` | Any active role | Returns `{"user":{…}}`. |
| `PATCH /auth/me` | Any active role + CSRF | Updates the user's name; email or password changes require the current password. |
| `POST /auth/me/avatar`, `GET /auth/me/avatar`, `DELETE /auth/me/avatar` | Any active role; CSRF required for writes | Uploads or removes a JPEG, PNG, or WebP profile picture (maximum 1 MB), or returns the signed-in user's image. |
| `PATCH /auth/me/preferences` | Any active role + CSRF | Updates boolean `travel_alerts`, `service_updates`, and `product_updates` choices, stored in the user's account preferences. |
| `POST /auth/me/deactivate` | Any active role + CSRF | Requires `{ "current_password":"…", "confirmation":"DEACTIVATE" }`; disables the account and invalidates its sessions. |
| `POST /auth/me/delete` | Any active role + CSRF | Requires `{ "current_password":"…", "confirmation":"DELETE" }`; permanently deletes the account. |

### Public routes, fares, alerts and reports

| Method and path | Access | Request / response |
| --- | --- | --- |
| `GET /routes?q=&page=&per_page=` | Public | Search approved routes by number, name, origin or destination. |
| `GET /routes/{slug}` | Public | Returns `{"route":{…}}`, with ordered stages and current approved fare. |
| `GET /routes/{route_id}/stages` | Public | Returns ordered stages for an approved route. |
| `GET /fares?route_id=` | Public | Approved fares for approved routes. |
| `POST /routes/{route_id}/fares` | Admin or approved operator + CSRF | `{ "min_fare":50, "max_fare":80, "note":"…" }`; operator submissions require ownership and await admin review. |
| `POST /routes` | Admin or approved operator + CSRF | `{ "route_number":"<source-backed number>", "name":"<source-backed name>", "origin":"<verified origin>", "destination":"<verified destination>", "stages":[{"name":"<verified stage>"}] }`; new routes await review. |
| `PATCH /routes/{route_id}`, `DELETE /routes/{route_id}` | Admin + CSRF | Update route fields or remove the route. |
| `POST /routes/{route_id}/stages` | Admin + CSRF | `{ "name":"Museum Hill", "sequence":2, "latitude":-1.27, "longitude":36.81 }`; coordinates are optional. |
| `PATCH /stages/{stage_id}`, `DELETE /stages/{stage_id}` | Admin + CSRF | Update or remove a stage. |
| `GET /alerts?area=&page=&per_page=` | Public | Published/live travel alerts only. |
| `GET /alerts/{alert_id}` | Public | One live alert. |
| `POST /alerts` | Admin or approved operator + CSRF | `{ "title":"…", "description":"…", "area":"Westlands", "severity":"moderate", "route_id":1 }`; operator alert submissions await review. |
| `POST /reports` | Public or signed-in + CSRF if signed in | `{ "report_type":"fare", "route_id":1, "location":"Museum Hill", "details":"At least 10 characters", "anonymous":false }`; `route_id` is optional. |
| `GET /reports`, `DELETE /reports/{report_id}` | Passenger or admin; owner checks + CSRF for delete | Passengers see their own reports; passengers can withdraw only pending reports. |
| `GET /reports/{report_id}` | Passenger, admin, or owning operator | Report visibility is limited to its reporter, admins, and the operator assigned to its route. |
| `GET /operating-updates?route_id=` | Public | Published operating updates only. |

### Journeys and saved routes

| Method and path | Access | Request / response |
| --- | --- | --- |
| `GET /journeys/options?origin=…&destination=…` | Public; signed-in searches are recorded | Returns approved routes serving both locations. |
| `GET /journey-searches` | Passenger | Recent searches for the signed-in passenger. |
| `GET /journeys` | Passenger | The passenger's journey history. |
| `POST /journeys` | Passenger + CSRF | `{ "origin":"Kencom", "destination":"Westlands", "route_id":1, "travel_date":"2026-12-18T08:30:00Z" }`; route and date are optional. |
| `DELETE /journeys/{journey_id}` | Owning passenger + CSRF | Removes a passenger's own journey. |
| `GET /saved-routes` | Passenger | The passenger's saved routes. |
| `POST /saved-routes` | Passenger + CSRF | `{ "route_id":1 }`; duplicate saves return `409`. |
| `DELETE /saved-routes/{saved_route_id}` | Owning passenger + CSRF | Removes a passenger's own saved route. |

### Verified map locations

Public route responses expose stage coordinates only after an administrator classifies the stop as `matatu_stage` or `bus_stop`, records a coordinate source/reference, and marks the coordinates verified. Updating coordinates or stop type clears verification until an administrator verifies the new data. The admin route-stage tools show unverified values and their verification metadata. Existing coordinates are migrated as unverified; no sample map coordinates are added.

The client uses React Leaflet and OpenStreetMap tiles; route polylines connect verified stops in listed sequence and are not turn-by-turn road directions.

### Dashboards

`GET /dashboards/passenger`, `/dashboards/admin`, and `/dashboards/operator` each require the matching signed-in role. They return the role's `user`, `overview`, and `tables` data. A mismatched role is rejected with `403`; pending/rejected operators receive a limited approval-status view.

### Administrator operations

All paths below are under `/admin`, require the admin role, and require CSRF headers for writes.

| Methods and paths | Purpose |
| --- | --- |
| `GET /users`, `POST /users`, `PATCH /users/{id}`, `DELETE /users/{id}` | Manage accounts. Create requests require `name`, `email`, `password`; operator role additionally requires `operator_name` and `license_number`. Prevents removing the last active admin. |
| `GET /operators`, `PATCH /operators/{id}/review` | List/filter operator profiles and approve/reject with `{ "status":"approved" }` or `rejected`. |
| `GET /routes`, `GET /routes/{id}`, `PATCH /routes/{id}/review` | List and inspect route records, manage their stages, and approve/reject listings. Administrative approval is not independent verification of service details. |
| `GET /fares`, `PATCH /fares/{id}/review`, `PATCH /fares/{id}`, `DELETE /fares/{id}` | Verify fare submissions or update/delete fare values. |
| `GET /reports`, `PATCH /reports/{id}`, `DELETE /reports/{id}` | Moderate reports with `moderation_status` of `in_review`, `resolved`, or `rejected`; optional `operator_response`. |
| `GET /alerts`, `PATCH /alerts/{id}`, `DELETE /alerts/{id}` | Manage alerts; update `title`, `description`, `area`, `severity`, `route_id`, and `status` (`draft`, `live`, `archived`). |
| `GET /route-submissions`, `PATCH /route-submissions/{id}/review` | Review operator route submissions with `{ "status":"approved", "review_note":"…" }`. |
| `GET /operating-updates`, `PATCH /operating-updates/{id}/review` | Publish or reject operator operating updates with `{ "status":"published" }` or `rejected`. |
| `GET /analytics` | Aggregate user, route, fare, report, alert, and journey counts. |

### Operator operations

All paths below require an approved operator profile and ownership checks. Writes require CSRF.

| Methods and paths | Purpose |
| --- | --- |
| `GET /operator/dashboard`, `GET /operator/routes`, `GET /operator/fares`, `GET /operator/operating-updates`, `GET /operator/reports`, `GET /operator/route-submissions` | List only the signed-in operator's data and reports for its routes. |
| `POST /operator/fare-updates` | Submit `{ "route_id":1, "min_fare":50, "max_fare":80, "note":"…" }` for review. |
| `POST /operator/operating-updates` | Submit `{ "route_id":1, "title":"…", "details":"…", "service_hours":"…" }` for review. |
| `POST /operator/route-submissions` | Submit `{ "submission_type":"update", "route_id":1, "changes":{"name":"…","stages":["Stage A","Stage B"]} }`; `submission_type:"create"` omits `route_id` and supplies route fields in `changes`. |
| `DELETE /operator/route-submissions/{id}` | Withdraw the operator's own pending submission. |
| `PATCH /operator/reports/{id}` | Respond to a passenger report on the operator's route with `{ "operator_response":"…" }`. |

## Tests

Run the API test suite with:

```bash
.venv/bin/python -m pytest
```

Tests use an isolated in-memory SQLite database. Migration upgrade/downgrade was also exercised against SQLite; production PostgreSQL should be validated in the deployment environment.
