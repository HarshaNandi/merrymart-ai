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
Visit http://localhost:5173.

## AI configuration
Without `OPENAI_API_KEY`, recommendations use product metadata, keyword relevance, recipient intent, interest matching and price ceilings. Set `OPENAI_API_KEY` in `backend/.env` to enable optional LLM-written catalogue-grounded recommendations. The API key is never sent to the browser. If the LLM service fails, the fallback remains operational.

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


## AI Gift Studio — Hackathon Edition
Open **AI Gift Finder** from the navigation. Enter recipient, interests, gifting personality and budget. The new `POST /api/ai/gift-plans` API generates up to three shoppable bundles from the real, in-stock SQLAlchemy product catalogue.

- Budget-constrained combination search for one to three products.
- Explainable bundles with actual INR prices, savings and budget remaining.
- Add individual products or an entire recommended bundle to the cart.
- Copy a custom gift-card note.
- OpenAI is optional: with a backend `OPENAI_API_KEY`, an LLM writes a personalized message. Without a key, catalogue recommendations and template notes still work.
- **Demo prompt:** recipient "My mother", interests "cozy home, relaxing evenings", budget ₹3,000, vibe "Thoughtful".
- API smoke test (after running backend): `POST http://localhost:8000/api/ai/gift-plans` with JSON `{"recipient":"My mother","interests":"cozy home","budget":3000,"vibe":"Thoughtful"}`.

After pulling the latest code, restart the backend and frontend servers. Run `pytest -q` from `backend` to include the gift planning tests.

**Honest limitations:** Recommendations are explainable rule-based ranking and bundle optimization; the optional LLM currently enhances the gift-card message, not product selection. The feature is not yet verified against a running installation or production environment. Product inventory remains locally simulated.

