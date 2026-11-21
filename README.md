# SkyFly

## Supabase authentication

The login page has separate sign-in, account creation, and password recovery flows. It is prepared for Supabase Authentication, but account actions stay inactive until the project URL and public key are configured.

1. Create a Supabase project and enable Email authentication.
2. Copy the project URL and the publishable/anon key from the Supabase API settings into `supabase-config.js`. These values are intended for browser use; never put a service-role key in this file.
3. In Supabase Authentication URL settings, add the site's local development URL and deployed URL to the allowed redirect URLs.
4. Serve this folder over HTTP (for example, with VS Code Live Server) and open `login.html`. Email confirmation and password reset require the redirect URLs and email settings to be configured in Supabase.

The site is static, so user accounts are managed by Supabase. A future profile or booking database can be connected separately using the authenticated user ID. Do not store passwords in browser storage or add a service-role key to client-side files.


## Flight search and booking (Duffel backend)

1. `cd backend && npm install`
2. Copy `.env.example` to `.env` and put your **Duffel test token** in it (never commit `.env`).
3. `node server.js` then open `backend/flights.html` (Live Server).
4. Flow: search (one-way/round trip, cabin class) → passenger details → `POST /api/orders` creates the booking and returns a booking reference.

Production notes:
- Host the backend (Render, Railway...) and set `window.SKYFLY_API_URL` in `backend/config.js`.
- Set `ALLOWED_ORIGINS` to your site URL so only your site can call the API.
- The order uses Duffel `balance` payments (sandbox). For real card payments, enable Duffel Payments and use Duffel's card/3DS components before calling `/api/orders`.
