"""Run against a disposable migrated PostgreSQL database only."""
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4
import os

import httpx
import pytest
from sqlalchemy import text
from db import engine, once, Conflict, deliver_one
from payments import Callback, accept

pytestmark = pytest.mark.skipif(os.getenv("VIBE_TEST_DB") != "disposable", reason="requires scratch DB")


def test_collision_and_retry():
    token = uuid4()
    def run(body, scope="tenant:user:create"):
        with engine.begin() as c:
            return once(c, scope, token, body, lambda _: {"id": str(uuid4())})["id"]
    with ThreadPoolExecutor(5) as pool:
        ids = list(pool.map(run, [{"a": 1}] * 8))
    assert len(set(ids)) == 1
    with pytest.raises(Conflict):
        run({"a": 2})
    assert run({"a": 1}, "other:user:create") != ids[0]
    with pytest.raises(RuntimeError):
        with engine.begin() as c:
            once(c, "rollback", token, {}, lambda _: {"id": "discard"})
            raise RuntimeError()
    assert run({}, "rollback") != "discard"


def test_confirmation_and_delivery(monkeypatch):
    tx, order = uuid4(), uuid4()
    with engine.begin() as c:
        c.execute(text("""INSERT INTO orders VALUES (:id,:owner,12345,'RUB',:tx,NULL)"""),
                  {"id": order, "owner": uuid4(), "tx": tx})
    monkeypatch.setenv("PLATEGA_MERCHANT", "test")
    monkeypatch.setenv("PLATEGA_SECRET", "secret")
    event = Callback(id=tx, amount="123.45", currency="RUB", status="CONFIRMED")
    def reply(request):
        assert request.url.path == f"/transaction/{tx}"
        return httpx.Response(200, json={"id": str(tx), "status": "CONFIRMED",
                              "paymentDetails": {"amount": 123.45, "currency": "RUB"}})
    with httpx.Client(transport=httpx.MockTransport(reply)) as client:
        with pytest.raises(PermissionError):
            accept(event, "test", "incorrect", client)
        with pytest.raises(Conflict):
            accept(event.model_copy(update={"amount": 2}), "test", "secret", client)
        with ThreadPoolExecutor(5) as pool:
            assert list(pool.map(lambda _: accept(event,"test","secret",client), range(6))) == [order]*6
    seen = []
    def send(key, body):
        seen.append((key, body["order_id"]))
    with ThreadPoolExecutor(5) as pool:
        list(pool.map(lambda _: deliver_one(send), range(6)))
    assert seen == [(f"fulfill:{order}", str(order))]
