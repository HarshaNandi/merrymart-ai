from main import Base,engine,SessionLocal,seed,GiftPlanRequest,build_gift_plans

def test_gift_plans_are_catalogue_grounded_and_within_budget():
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed(db)
        request=GiftPlanRequest(recipient='My mother',budget=3000,interests='home decoration, cozy evenings',vibe='Thoughtful')
        result=build_gift_plans(request,db)
        assert result['plans']
        assert len(result['plans'])<=3
        for plan in result['plans']:
            assert plan['total']<=3000
            assert plan['total']==sum(p['price'] for p in plan['products'])
            assert plan['remaining']==3000-plan['total']
            assert all(p['stock']>0 for p in plan['products'])

def test_gift_plans_no_false_results_for_tiny_budget():
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed(db)
        result=build_gift_plans(GiftPlanRequest(recipient='Friend',budget=200),db)
        assert result['plans']==[]
