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
