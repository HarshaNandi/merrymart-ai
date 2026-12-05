# 🎄 MerryMart AI — No-Database Demo

MerryMart AI is a Christmas shopping hackathon project built with **React + Vite + Tailwind** and **Node.js + Express**. **No MongoDB, SQL database, Python, or database account is required.**

## Included features
- Christmas-themed storefront with forty preloaded products, categories, search and sorting
- Registration and login with hashed passwords and short-lived JWTs (demo accounts)
- Cart, wishlist, coupon `MERRY10`, checkout, and order history
- Catalogue-grounded AI Gift Finder and gift bundle planner
- Budget Guardian with cheaper in-stock product substitutions
- Checkout recommendations, demo cash on delivery, and nonpayable QR codes
- Reviews and protected admin endpoints
- Single Node service serving the production React build and Express API

## ⚠️ Important: this is a disposable demo, not real e-commerce

**All data is held in Node.js memory.** Products load automatically at startup; registrations, carts, reviews, stock changes, and orders **are lost whenever the Node server restarts, crashes, or redeploys**. On hosting platforms, restarting or scaling to multiple processes can cause inconsistent sessions and records. It is **not** appropriate for real orders, personal information, real payments, or production business use.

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

## Admin mode

Registration creates non-admin accounts. This demo does not expose a public admin promotion endpoint. Admin routes remain protected; no default admin password is provisioned. If you need to demonstrate admin screens, add a secure, temporary development-only bootstrap flow rather than making every user an administrator.

## Common errors

- **`concurrently` is not recognized:** run `npm install` in the root directory.
- **`ECONNREFUSED 127.0.0.1:8000`:** the Node server did not start or the port is already taken; run `npm run dev:api` to see the exact error.
- **Port 8000 busy:** stop your old Uvicorn/Python process and run `npm run dev` again.
- **Backend unavailable:** check http://localhost:8000/api/health and verify you ran `npm run dev` from the root.
- **Login fails after restart:** register again; demo user accounts exist only in memory.
