# 🎄 MerryMart AI — Full MERN Edition

**Your Smarter Christmas Shopping Companion** | India · INR (₹)

A single-repository, full-stack **MongoDB + Express + React + Node.js** Christmas e-commerce application. No Python, FastAPI, or SQLite is needed for this version.

## What's inside
- **Frontend:** React, Vite, Tailwind, Lucide icons, responsive Christmas storefront.
- **Backend:** Node.js / Express with REST API at `/api/*`.
- **Database:** MongoDB Atlas via Mongoose. Seed catalogue of 40 products.
- **Authentication:** bcrypt password hashes, JWT, admin-only routes.
- **Shopping:** categories, search, filtering/sorting, individual product pages, persistent cart, wishlist, shipping address, coupon calculations, orders/history, reviews and admin product/inventory management.
- **Smart shopping:** AI Gift Studio, catalogue-grounded gift bundles, Budget Guardian, recommendation assistant, checkout companion.
- **Checkout:** server-calculated pricing, atomic MongoDB Atlas transactions for stock/orders/cart, demo COD and demo QR codes.
- **Payment safety:** When UPI_MERCHANT_VPA is blank, QR does **not** transfer money. An optional merchant UPI deeplink can generate a real payment request, but **cannot verify payment** and never marks the order paid. QR orders remain pending and cannot be dispatched through the admin interface without verified payment infrastructure.
- **Same-origin production deployment:** Express serves the React production build, so browser API calls use `/api` on the same host.

## Requirements
- Node.js 20+ and npm.
- **MongoDB Atlas** cluster (recommended, free tier may be available). The checkout uses MongoDB transactions requiring a replica set. A standalone local MongoDB server will not support the transaction flow without replica-set configuration.
- No separate Python installation required.

## Local installation on Windows
Open PowerShell in the repository root (where `package.json` is).

```powershell
git pull origin main
npm install
npm --prefix frontend install
Copy-Item .env.example .env
```

Edit **root `.env`** and set the real `MONGODB_URI` from your MongoDB Atlas database connection plus a strong random `JWT_SECRET` of at least 24 characters. Atlas must allow connections from your computer's IP address, and you need a database user. Never share your connection string or commit `.env`.

```powershell
npm run dev
```

This starts **both** servers from one terminal:
- React (Vite): http://localhost:5173
- Express API: http://localhost:8000/api/health
- Vite proxies `/api` to Express. Your browser **does not need a separate VITE_API_URL**.
- First startup seeds the 40-product catalogue without overwriting existing records.

Stop servers with `Ctrl+C`.

## Production single-service hosting (Render recommended)
Deploy this same GitHub repo as a **Node web service**, not as a static-only Vercel frontend:
- Build command: `npm install && npm run build`
- Start command: `npm start`
- Health endpoint: `/api/health`
- Root directory: repository root
- Environment variables: `MONGODB_URI` (Atlas), `JWT_SECRET`, `NODE_ENV=production`, optional `UPI_MERCHANT_VPA` and `UPI_MERCHANT_NAME`.
- `PORT` is supplied by the hosting service.
- A sample `render.yaml` is included.
- Express serves `frontend/dist` and the API on **one URL**, eliminating cross-host/localhost API confusion.

The included server is a standard always-on Node process. It is **not** a Vercel serverless function; for a single Vercel project, a separate serverless adaptation would be required. For this project, deploy the entire MERN app together as one Node web service.

## Demo workflow
1. Register and log in.
2. Shop the catalogue, add products, change quantities, and save wishlists.
3. Ask the assistant for gifts under ₹2,000.
4. Try **AI Gift Studio** to build a bundle for a recipient.
5. In Cart, use **Budget Guardian** to suggest lower-priced same-category products.
6. Checkout, apply **MERRY10**, enter a valid six-digit Indian PIN code.
7. Choose **QR** for a non-payment demo QR, or demo cash on delivery.
8. Open order history; admin can review inventory and orders.

## Administrator access
All users register as non-admin. For a trusted demo database you control, promote your account manually using MongoDB Atlas's document editor: find your user in the `users` collection and set `is_admin: true`, then sign out/in. **Never add a public 'become admin' route.**

## Tests
```powershell
npm test
npm run build
```
`npm test` tests the deterministic gift recommendations and budget calculations; it does not replace an end-to-end API integration suite. Check `/api/health` after MongoDB connects. Test checkout with two browser sessions and real database transactions before the hackathon.

## Security and known limitations
- Prices and discounts are calculated on the server. Checkout stock updates, order creation and cart deletion run in a MongoDB transaction (requires replica set).
- Passwords are hashed and JWTs expire after seven days.
- Rate limiting protects login and registration.
- This is a hackathon demo, not a production payment platform. It does **not** have verified payment gateway webhooks, refunds, automated restocking after cancellation, delivery tracking, or full production monitoring.
- Product images are referenced from Unsplash and require internet.
- AI recommendation and bundle engines are explainable catalogue-based algorithms. They do not pretend to be an LLM. The previous optional Python LLM enhancement has not been ported to this Node version; an LLM provider can be added server-side later.
- MongoDB Atlas credentials, JWT secrets, and optional UPI account information belong **only** in root `.env` or your hosting provider's secret settings.

## Troubleshooting
- **Backend unavailable:** `npm run dev` must show both Express and Vite running. Express will exit with a clear error if `MONGODB_URI` or `JWT_SECRET` is missing.
- **Mongo connection timeout:** check Atlas connection string, database user, network rules and DNS.
- **Port 8000 already in use:** stop the old FastAPI process before starting Node. Use `netstat -ano | findstr :8000`, inspect the PID, and only stop a known obsolete process.
- **localhost:8000 returns Not Found:** use `http://localhost:8000/api/health`. In development the frontend is at `http://localhost:5173`; in production both are on the same URL.
- **Vite shows products but checkout fails:** verify MongoDB Atlas supports transactions, and review the Express terminal error.
