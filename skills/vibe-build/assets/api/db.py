import hashlib
import json
import os
from collections.abc import Callable
from uuid import UUID, uuid4

from sqlalchemy import Connection, create_engine, text

engine = create_engine(os.getenv("DATABASE_URL", "postgresql+psycopg://localhost/vibekit"),
                       pool_pre_ping=True, pool_size=5, max_overflow=5)


class Conflict(Exception):
    """Map to 409 without disclosing the previous request."""


def once(conn: Connection, scope: str, key: UUID, body: dict,
         write: Callable[[Connection], dict]) -> dict:
    """Inside engine.begin(), after authz. Scope comes from authenticated tenant/user/operation."""
    digest = hashlib.sha256(json.dumps(body, sort_keys=True, separators=(",", ":"),
                                      allow_nan=False).encode()).hexdigest()
    args = {"scope": scope, "token": key, "digest": digest}
    claimed = conn.scalar(text("""
        INSERT INTO receipts(scope,token,digest) VALUES (:scope,:token,:digest)
        ON CONFLICT DO NOTHING RETURNING true
    """), args)
    if not claimed:
        # PostgreSQL READ COMMITTED: the losing insert waited for commit or rollback.
        prior = conn.execute(text("""
            SELECT digest,result FROM receipts WHERE scope=:scope AND token=:token
        """), args).one()
        if prior.digest != digest:
            raise Conflict()
        return prior.result
    result = write(conn)
    conn.execute(text("""
        UPDATE receipts SET result=CAST(:response AS jsonb) WHERE scope=:scope AND token=:token
    """), {**args, "response": json.dumps(result, allow_nan=False)})
    return result


def confirm(conn: Connection, tx: UUID, amount_minor: int, currency: str) -> UUID:
    """Only for a verified current CONFIRMED payment, matched to a server-created order."""
    row = conn.execute(text("""
        SELECT * FROM orders WHERE transaction_id=:tx FOR UPDATE
    """), {"tx": tx}).one_or_none()
    if not row or (row.amount_minor, row.currency) != (amount_minor, currency):
        raise Conflict()
    if row.paid_at is None:
        conn.execute(text("UPDATE orders SET paid_at=now() WHERE id=:id"), {"id": row.id})
        conn.execute(text("""
            INSERT INTO outbox(event_key,payload) VALUES (:key, CAST(:body AS jsonb))
        """), {"key": f"fulfill:{row.id}", "body": json.dumps({"order_id": str(row.id)})})
    return row.id


def deliver_one(send: Callable[[str, dict], None]) -> bool:
    """At-least-once. Consumer must dedupe event_key; send must time out before the lease ends."""
    lease = uuid4()
    with engine.begin() as conn:
        row = conn.execute(text("""
            UPDATE outbox SET lease=:lease, attempts=attempts+1, available_at=now()+interval '60 seconds'
            WHERE id=(SELECT id FROM outbox WHERE sent_at IS NULL AND attempts<10 AND available_at<=now()
                      ORDER BY available_at,id LIMIT 1 FOR UPDATE SKIP LOCKED)
            RETURNING id,event_key,payload
        """), {"lease": lease}).one_or_none()
    if not row:
        return False
    send(row.event_key, row.payload)
    with engine.begin() as conn:
        conn.execute(text("UPDATE outbox SET sent_at=now() WHERE id=:id AND lease=:lease"),
                     {"id": row.id, "lease": lease})
    return True
