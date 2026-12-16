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
- `/journey-planner` — sample route matching
- `/alerts` — illustrative community updates
- `/reports` — browser-local demo report submission
- `/about` — product and data context

Route, fare and alert samples live in `src/data/nairobi.js`; route lookup and reporting are kept in `src/services/` so the mock implementation can be replaced without coupling UI components to an API. Set `NEXT_PUBLIC_API_URL` to configure the shared JSON request helper in `src/services/api.js` when a Flask API is available. The MVP does not send report submissions to a server.

## Appearance and MVP scope

The navigation theme toggle switches between light and dark mode. First visits follow the operating-system theme; an explicit choice is saved in this browser and remains active across visits. If no choice is saved, the page follows operating-system theme changes.

Authentication and admin/operator/passenger workspaces are not part of this public commuter MVP; those routes return the shared not-found page and are not linked from the public navigation.

All route, fare and alert content is illustrative. Confirm current service information with a local operator before travel.
