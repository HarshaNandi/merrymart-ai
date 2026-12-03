import httpx
from fastapi.testclient import TestClient

import gift_bundles
from main import Product, SessionLocal, app

SAMPLE = "Christmas gifts for my parents under ₹3,200. Dad loves tech, Mom likes candles. No skincare."


def start(client):
    response = client.post("/api/ai/bundle", json={"message": SAMPLE})
    assert response.status_code == 200
    return response.json()


def previous(bundle):
    return {
        "previous_plan": bundle["plan"],
        "previous": [{"slot": item["slot"], "product_id": item["product"]["id"]} for item in bundle["items"]],
    }


def test_bundle_then_cheaper_swap(monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    with TestClient(app) as client:
        bundle = start(client)
        assert bundle["mode"] == "catalogue"
        assert bundle["plan"]["budget"] == 3200
        assert [gift["recipient"] for gift in bundle["items"]] == ["Dad", "Mom"]
        assert "Candle" in bundle["items"][1]["product"]["name"]
        assert all(gift["product"]["stock"] > 0 for gift in bundle["items"])
        assert all("skincare" not in gift["product"]["name"].lower() for gift in bundle["items"])
        assert bundle["total"] <= 3200
        response = client.post("/api/ai/bundle", json={
            "message": "Swap Mom’s gift for something cheaper", **previous(bundle),
        })
        assert response.status_code == 200
        swapped = response.json()
        assert swapped["items"][0]["product"]["id"] == bundle["items"][0]["product"]["id"]
        assert swapped["items"][1]["product"]["id"] != bundle["items"][1]["product"]["id"]
        assert swapped["total"] < bundle["total"]


def test_does_not_guess_budget_or_make_an_unaffordable_bundle(monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    with TestClient(app) as client:
        for message in ("Gifts for my parents", "Gifts for my parents under ₹100"):
            payload = client.post("/api/ai/bundle", json={"message": message}).json()
            assert payload["items"] == []
        assert gift_bundles.explicit_budget("A laptop under 3.2k") == 3200


def test_model_interprets_but_cannot_relax_numeric_cap(monkeypatch):
    monkeypatch.setenv("OPENAI_API_KEY", "test-only")

    class FakeAI:
        def __init__(self, **kwargs): pass
        async def __aenter__(self): return self
        async def __aexit__(self, *args): pass
        async def post(self, url, *, json, headers):
            assert json["response_format"] == {"type": "json_object"}
            content = '{"budget":4200,"recipients":[{"recipient":"Asha","interests":"tech"}]}'
            return httpx.Response(200, json={"choices": [{"message": {"content": content}}]},
                                  request=httpx.Request("POST", url))

    monkeypatch.setattr(gift_bundles.httpx, "AsyncClient", FakeAI)
    with TestClient(app) as client:
        r = client.post("/api/ai/bundle", json={"message": "For Asha, strictly under ₹2,000."}).json()
        assert r["mode"] == "llm"
        assert r["plan"]["budget"] == 2000
        assert r["items"][0]["recipient"] == "Asha"
        assert r["total"] <= 2000


def test_bundle_cart_requires_account_and_rechecks_price_and_stock(monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    with TestClient(app) as client:
        bundle = start(client)
        ids = [item["product"]["id"] for item in bundle["items"]]
        assert client.post("/api/cart/bundle", json={"product_ids": ids, "budget": 3200}).status_code == 401
        signup = client.post("/api/auth/register", json={
            "name": "Gift Bundle Tester", "email": "bundle@example.com", "password": "localtestpassword",
        })
        assert signup.status_code == 200
        auth = {"Authorization": "Bearer " + signup.json()["token"]}
        assert client.post("/api/cart/bundle", json={"product_ids": ids, "budget": 5}, headers=auth).status_code == 409
        with SessionLocal() as db:
            product = db.get(Product, ids[0])
            stock = product.stock
            product.stock = 0
            db.commit()
        try:
            response = client.post("/api/cart/bundle", json={"product_ids": ids, "budget": 3200}, headers=auth)
            assert response.status_code == 409
            assert client.get("/api/cart", headers=auth).json()["items"] == []
        finally:
            with SessionLocal() as db:
                product = db.get(Product, ids[0])
                product.stock = stock
                db.commit()
        added = client.post("/api/cart/bundle", json={"product_ids": ids, "budget": 3200}, headers=auth)
        assert added.status_code == 200
        assert {i["product"]["id"] for i in added.json()["items"]} == set(ids)
