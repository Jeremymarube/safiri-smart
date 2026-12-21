# SafiriSmart client

SafiriSmart is a Nairobi public transport information MVP built with the Next.js App Router, JavaScript and Tailwind CSS v4.

## Run locally

Use Node.js 20.9 or newer (required by the installed Next.js version), then install dependencies and start the development server:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Public pages

- `/` — home and quick journey search
- `/routes` and `/routes/[slug]` — route explorer and details
- `/journey-planner` — search approved route listings
- `/alerts` — published travel alerts
- `/reports` — submit community reports to the API
- `/about` — product and data context

Configure `NEXT_PUBLIC_API_URL` (for example `http://127.0.0.1:5000`) to load route, fare, journey, alert, report and dashboard data from the Flask API. The shared request helper includes cookies and CSRF headers for authenticated writes. Data-backed pages show an API error or configuration state rather than treating local examples as live transport data. The backend's `seed-demo` command creates explicitly unverified routes and fares as pending records; they remain hidden from passengers until reviewed.

## Role dashboards

- `/passenger/dashboard` — journey history, saved routes, travel alerts, recent searches and passenger reports
- `/admin/dashboard` — platform overview, user, route, fare, operator, report, alert and analytics workspaces
- `/operator/dashboard` — route and operating information, fare updates, passenger reports and submissions

Each workspace has role-specific navigation. With the API configured, the dashboard data is loaded for the authenticated role and write actions use the backend's permission-checked endpoints. Use `/login` and `/register` for passenger or operator accounts; operator accounts require administrator approval, and admin access is provisioned server-side. The shared light/dark theme preference applies across dashboards and public pages.

## Authentication providers and password recovery

Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_API_URL`. Google sign-in and password recovery are intentionally disabled by default because this API does not yet implement provider verification or reset-email endpoints. The UI shows Google as unavailable and keeps reset actions disabled rather than simulating success.

Enable Google only after the backend implements `POST /api/v1/auth/google` and verifies Google ID-token signatures, issuer, expiry, audience, and verified email before issuing the existing HTTP-only session cookies. Configure the web OAuth client ID as `NEXT_PUBLIC_GOOGLE_CLIENT_ID` and set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` only after that endpoint is deployed. The backend must never accept `admin` as a public OAuth role.

Enable recovery only after the backend implements `POST /api/v1/auth/password-reset/request` and `POST /api/v1/auth/password-reset/confirm`, with a configured transactional email provider, single-use expiring reset tokens, and session revocation after a password change. Set `NEXT_PUBLIC_PASSWORD_RESET_ENABLED=true` only after both endpoints and email delivery are working. See the backend README for the required request contracts and security behavior.

See [`../server/README.md`](../server/README.md) for backend setup, authentication and API documentation.

## Appearance and MVP scope

The navigation theme toggle switches between light and dark mode. First visits follow the operating-system theme; an explicit choice is saved in this browser and remains active across visits. If no choice is saved, the page follows operating-system theme changes.

Route details show an OpenStreetMap view when at least two stages have stored coordinates. Stage locations are managed by administrators; coordinates are not inferred or fabricated.

Confirm current service information with a local operator before travel. Administrative approval is not independent confirmation that a route or fare is current.
