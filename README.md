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


## Shopping system, AI checkout and QR generation

The storefront now includes **40 seeded products** across seven categories. Startup seeds the 20 additional products only if they are missing, without deleting existing products or orders. The cart is persisted per authenticated user with stock validation. Coupon code `MERRY10` is computed on the server.

The new checkout route is `POST /api/checkout/place` with shipping details, `coupon` and `payment_method` set to `cod` or `qr`. Other new routes:
- `POST /api/checkout/quote`: authenticated, authoritative subtotal, discount and total
- `GET /api/checkout/ai-advice`: catalogue-grounded cart tips and optional add-ons
- `GET /api/checkout/payment/{order_id}`: authenticated QR/status lookup for the order owner

**QR is not a payment gateway.** By default the code embeds an unmistakable demo-only payload, which cannot transfer money. If you own a merchant UPI ID, set `UPI_MERCHANT_VPA` and `UPI_MERCHANT_NAME` in `backend/.env`: QR will encode a UPI payment intent for the order amount and unique reference. **There is no automatic payment confirmation** and QR orders remain `awaiting_payment` / `pending`. Do not dispatch them without independent merchant-side verification. Use a proper test-mode gateway with verified server webhooks before accepting real payments. Never use a screenshot or user click as proof of transfer.

For the showcase demo choose QR in checkout, create an order, and scan the generated DEMO QR with a generic scanner to inspect its reference. To demonstrate real-money UI with an owned UPI VPA, note explicitly that this can initiate a real payment and will not auto-update order status.

After `git pull`, install the new Python dependency using `.\\.venv\\Scripts\\python.exe -m pip install -r requirements.txt` (PowerShell from `backend`). Restart both servers. All schema changes are additive and tables are created automatically on startup.

Known limitations: SQLite stock updates are sufficient for a local single-user hackathon demonstration, not high-concurrency production. QR orders reserve stock without an automatic expiry/release mechanism. The checkout AI advice is deterministic and catalogue-grounded, not LLM generated. Existing legacy COD orders use the original checkout endpoint; new orders created in the upgraded UI use the new route.


## AI Budget Guardian — real-world shopping problem

**Problem:** Festive shoppers routinely overrun their gift budgets or accept irrelevant low-quality substitutes. A transparent shopping assistant should find savings without changing the cart unexpectedly.

**Solution:** Open **Cart → AI Budget Guardian**. Enter the maximum spending budget and a minimum acceptable product rating. The assistant:
1. Calculates how far the saved cart exceeds the budget based on authoritative backend prices.
2. Suggests cheaper, *in-stock alternatives from the same category* with ratings and explainable savings.
3. Calculates potential savings and estimated cart total if all suggested swaps are approved.
4. Lets you approve alternatives **one at a time**. The backend rechecks ownership, stock, category and price before modifying a cart item, preserving quantities.
5. Works without an API key. This is intentionally **catalogue-grounded decision support**, not a pretend LLM.

**API:** `POST /api/ai/budget-guardian` takes `{"budget":2500,"minimum_rating":3.5}` (requires bearer login). `POST /api/cart/swap` takes `{"old_product_id":1,"new_product_id":3}` and requires bearer login. Totals returned here are estimates before coupons; only `POST /api/checkout/quote` calculates the payable amount.

**Test:** `cd backend && pytest -q` (includes `test_budget_guardian.py`). Demo: register, add Wireless Noise-Cancelling Headphones, open cart, choose budget ₹2,000, click Analyze, review alternatives and approve a same-category cheaper swap.

**Limitations:** This is a deterministic recommendation and matching algorithm based on available products. It is not a learned preference model. With a small catalogue some categories might lack a cheaper replacement. A user must explicitly approve each substitution. Production use should add database concurrency controls and full integration tests.
