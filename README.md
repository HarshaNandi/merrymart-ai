# 🎄 MerryMart AI
**Your Smarter Christmas Shopping Companion** — full-stack Christmas e-commerce hackathon project for India.

## Features
- Responsive React storefront, Christmas countdown, holiday collections, promotions, product detail, search, sorting, categories and budget filters.
- Registration/login with hashed passwords, signed JWT, protected cart, wishlist, order history, reviews.
- Persistent SQLite database with SQLAlchemy models for users, categories, products, carts, orders, order items, wishlists, reviews and discounts.
- AI gift finder, catalogue-grounded chatbot, natural language budget search and optional OpenAI LLM enhancement with deterministic fallback.
- Demo checkout (simulated cash on delivery, **not a real payment**) with stock deduction and promo code `MERRY10`.
- Admin-only statistics, product create/edit/delete, inventory updates, order statuses.
- Seed catalogue of 20 products across seven categories, priced in INR.

## Prerequisites
Python 3.10+ and Node.js 20+.

## Run locally
Open two terminals in the project root.

**Backend:**
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp ../.env.example .env  # Windows PowerShell: Copy-Item ../.env.example .env
# Edit .env and set JWT_SECRET to a random value
uvicorn main:app --reload --port 8000
```
The database is created and sample products seeded automatically on first startup. API docs: http://localhost:8000/docs.

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```
Open the **Local** URL printed by Vite on the computer running both terminals. By default, the storefront is http://localhost:5173/ and the FastAPI backend is http://localhost:8000/. The backend home links to the storefront, API documentation, and health check; it does not start React.

If the storefront will not open, keep the frontend terminal running and check for an npm or Vite error. If the page opens but products do not load, first check http://localhost:8000/api/health, then make sure the backend's `CORS_ORIGINS` includes the storefront's exact origin (including its port). Restart the backend if you edit `backend/.env`. If the backend is on a different address, set `VITE_API_URL` in `frontend/.env.local` and restart Vite.

## AI configuration
Without `OPENAI_API_KEY`, recommendations use product metadata, keyword relevance, recipient intent, interest matching and price ceilings. Set `OPENAI_API_KEY` in `backend/.env` to enable optional LLM-written catalogue-grounded recommendations. The API key is never sent to the browser. If the LLM service fails, the fallback remains operational.

## Hackathon demo: AI Gift Bundles
1. Open **AI Gift Bundles** and click **Try the sample prompt**, or type: “Christmas gifts for my parents under ₹3,200. Dad loves tech, Mom likes candles. No skincare.”
2. Check who each item is for, why it fits, the total, and how much budget is left.
3. Ask “Swap Mom’s gift for something cheaper,” or click **Find cheaper** on her gift. Dad’s gift stays in place.
4. Sign in and use **Add bundle to bag**. The server checks current stock and prices again before adding any gifts.

With `OPENAI_API_KEY` set in `backend/.env`, the model interprets recipients, interests, budgets, exclusions and swap requests; it does not control prices, stock, or the cart. The UI labels AI interpretation separately from the built-in catalogue demo mode, which works with an empty key or if the model call fails. Restart the backend after changing its configuration. Use a test key with appropriate limits before a live demo; never commit the key.

## Admin setup
Register a normal user in the frontend. Stop the backend, then from the `backend` folder run:
```bash
python -c "from main import SessionLocal,User; db=SessionLocal(); u=db.query(User).filter_by(email='YOUR_EMAIL@example.com').first(); assert u, 'Register first'; u.is_admin=True; db.commit(); print('Admin enabled')"
```
Replace `YOUR_EMAIL@example.com` with your own registered email, restart the backend and sign in again. Never expose this command as a public API endpoint.

## Testing
```bash
cd backend
pytest -q
```
Test manually: register; browse/search/filter; add to cart; adjust quantity; save wishlist; submit a review; ask assistant for gifts under ₹2,000; use gift finder; checkout with six-digit Indian PIN and `MERRY10`; inspect order history; promote admin and test CRUD and status changes. Check `/api/health` and `/docs`. Frontend production build: `cd frontend && npm run build`.

## Limitations / production hardening
This is a functional local hackathon demo, **not a production-ready payments platform**. Checkout simulates cash on delivery. Newsletter sign-up is session-only. Product images reference Unsplash and require internet access; replace broken/unsuitable images before judging. For production add migrations, rate limiting, email verification, password reset, server-side payment verification, database transactions with row locks, stronger audit logging, secure deployment, comprehensive accessibility and automated end-to-end tests. SQLite is intended for local development. Keep `.env` private. Do not use the development JWT secret in production.
