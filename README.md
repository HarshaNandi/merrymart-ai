# 🎄 MerryMart AI — No-Database Demo

MerryMart AI is a Christmas shopping hackathon project built with **React + Vite + Tailwind** and **Node.js + Express**. **No MongoDB, SQL database, Python, or database account is required.**

## Included features
- Christmas-themed storefront with forty preloaded products, categories, search and sorting
- **No login or registration:** signed HttpOnly guest cookies keep each browser's demo cart, wishlist and order history separate until the server resets
- Cart, wishlist, coupon `MERRY10`, checkout, and order history
- Catalogue-grounded AI Gift Finder and gift bundle planner
- Budget Guardian with cheaper in-stock product substitutions
- Checkout recommendations, demo cash on delivery, and nonpayable QR codes
- Reviews and protected admin endpoints
- Single Node service serving the production React build and Express API

## ⚠️ Important: this is a disposable demo, not real e-commerce

**All data is held in Node.js memory.** Products load automatically at startup; guest carts, reviews, stock changes, and orders **are lost whenever the Node server restarts, crashes, or redeploys**. On hosting platforms, restarting or scaling to multiple processes can cause inconsistent sessions and records. It is **not** appropriate for real orders, personal information, real payments, or production business use.

There are no real payment requests. QR checkout creates a **DEMO / NO PAYMENT** QR code and does not verify payment. AI recommendations are catalogue-based rules, not externally hosted LLM inference. No persistent customer data is stored in a database.

## Start locally (Windows PowerShell)

Install Node.js 20+ first. In the **repository root**, not the obsolete `backend` directory:

```powershell
cd "C:\Users\HARSHA NANDI\OneDrive\Desktop\react\merrymart-ai"
git pull origin main
npm install
npm --prefix frontend install
npm run dev
```

That's it! **No `.env` required locally**, and no MongoDB connection string is needed. Optional environment settings are documented in `.env.example`.

- React development page: http://localhost:5173
- Express API health: http://localhost:8000/api/health
- Vite automatically proxies `/api` to Express.

The health response reports `"database":"none"`. Products should appear immediately after Node starts. To reset demo data, restart the Node process.

If an old Python/FastAPI server still uses port 8000, stop it before launching this version.

## Tests and build

```powershell
npm test
npm run build
```

## Deploy together as one service (Render)

Use this GitHub repository as a **Node web service**:
- Build command: `npm install && npm run build`
- Start command: `npm start`
- Health check: `/api/health`
- Environment: `NODE_ENV=production` and a long random `JWT_SECRET`
- A `render.yaml` template is included.

The Express server serves both `frontend/dist` and `/api` from the same host. This is easier than deploying Vite alone to Vercel while the Express API runs elsewhere.

**Hosting note:** Render restarts/redeploys erase all demo accounts and orders; single-process deployment only. This deliberately trades persistence for zero database setup.

## Admin mode (removed)

Login and registration screens and admin controls are removed. This demo is focused on the customer shopping, AI recommendation, Gift Studio, Budget Guardian, and checkout journeys.

## Common errors

- **`concurrently` is not recognized:** run `npm install` in the root directory.
- **`ECONNREFUSED 127.0.0.1:8000`:** the Node server did not start or the port is already taken; run `npm run dev:api` to see the exact error.
- **Port 8000 busy:** stop your old Uvicorn/Python process and run `npm run dev` again.
- **Backend unavailable:** check http://localhost:8000/api/health and verify you ran `npm run dev` from the root.
- **Guest cart disappears after restart:** expected. All demo session data resets when the Node server restarts.

## AI without login
- **AI Gift Finder / chat:** available immediately from the home page; submit a prompt such as “gift for gamer under ₹2000”. Results come from the forty-product catalogue (not an external LLM).
- **Gift Studio:** enter recipient, interests, and budget to generate bundles from products that are currently in stock.
- **Budget Guardian:** add items to the cart without signing in; open Cart, enter a budget, and analyze cheaper same-category alternatives. Approve any swaps explicitly.
- **Checkout assistant:** suggests complementary gifts, shows coupon discounts, and creates nonpayable demo payment QR codes.
- Guest sessions are stored in signed HttpOnly cookies and only work reliably on one running Node instance. No passwords, email registration, or MongoDB are used.


## NEW: AI Gift Lab (no account or database required)

Open **AI Gift Lab** in the site navigation, or navigate using the mobile menu.

**Group Gift Planner:** Add up to eight gift recipients (name and interests) and one shared total budget. The server uses a bounded beam-search optimization over available catalogue products to select **one unique in-stock gift per matched recipient**, never exceeds the shared budget, and explicitly shows any recipient it could not match. Each recommendation explains the keyword matches used. Approve each gift through **Add to bag**.

**Gift Comparison Assistant:** Select two or three different catalogue products, set a budget, then compare price, original-price savings, rating, stock, budget compatibility and a leading eligible choice. All facts come from the current product catalogue. It does **not** use external review sources.

**API routes (no login):**
- `POST /api/ai/group-planner`: `{"budget":4000,"recipients":[{"name":"Mom","interests":"cozy home"},{"name":"Friend","interests":"music and tech"}]}`
- `POST /api/ai/compare`: `{"product_ids":[1,2],"budget":3500}`

**Testing:** `npm test` includes `server/gift-lab.test.js` and guest API smoke coverage in `server/guest-smoke.test.js`. These tools use explainable, heuristic catalogue matching rather than an external LLM, so they are free of AI provider API keys and network dependencies beyond the running Express app.

## Netlify deployment

The root `netlify.toml` configures `npm run build`, publish directory `frontend/dist`, the SPA fallback, and an Express Netlify Function for `/api/*`. Import the GitHub repo with branch `main`, an empty base directory, and deploy. Check `https://YOUR-SITE.netlify.app/api/health` after deployment.

IMPORTANT: Without a database, serverless carts, orders and guest sessions may vanish between requests. Catalogue and recommendation routes do not require persistence, but checkout is only an unreliable demo on Netlify and should never be used for real orders or payments. An always-on single Node server is better for a stateful no-database hackathon demo.

## Netlify API runtime update (December 2026)

This project now uses **Netlify Server** at `netlify/server/index.js` to serve Express directly at `/api/*`. It no longer uses the old `serverless-http` adapter or an `/api/*` redirect to a Netlify Function. Keep the base directory empty, build command `npm run build`, publish directory `frontend/dist`, and Node 22. The previous Netlify Functions folder setting can be left empty; it is unused by this project.

**Required production environment variable:** `JWT_SECRET`, set securely in Netlify's environment variable settings with at least 32 random characters. Then trigger a fresh deploy of the latest `main` commit. Verify `/api/health` returns JSON before checking products and AI. If this endpoint fails, look at the Netlify **Server logs** / runtime logs; frontend build success does not prove backend startup.

Caution: No-database carts and orders are stored only in a running server instance's memory. Netlify can restart/scale the server, so session state can be lost; this remains a hackathon demo, not persistent e-commerce.

<!-- Deployment trigger: refresh Netlify Git-connected production build after native Express server configuration. -->
