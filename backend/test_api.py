from fastapi.testclient import TestClient
from main import app
from main import Base,engine,SessionLocal,seed,recommend_logic,RecommendIn,Product

def test_seed_and_recommendations():
 Base.metadata.create_all(engine)
 with SessionLocal() as db:
  seed(db)
  assert db.query(Product).count()>=20
  result=recommend_logic(RecommendIn(message='electronics under ₹5000'),db)
  assert result['products']
  assert all(p['price']<=5000 for p in result['products'])

def test_budget_with_no_results():
 with SessionLocal() as db:
  result=recommend_logic(RecommendIn(message='gifts under ₹10'),db)
  assert result['products']==[]


def test_api_home_points_to_storefront():
 client = TestClient(app)
 response = client.get('/')
 assert response.status_code == 200
 assert response.headers['content-type'].startswith('text/html')
 assert 'href="http://localhost:5173/"' in response.text
 assert 'href="/docs"' in response.text
 assert 'href="/api/health"' in response.text
 assert client.get('/api/health').json() == {'status': 'ok'}
