"""Platega: one-off RUB hosted checkout only. Attach callback after configuring reconciliation."""
import json
import os
from decimal import Decimal
from hmac import compare_digest
from uuid import UUID

import httpx
from pydantic import BaseModel, Field, HttpUrl

from db import engine, confirm, Conflict


class Checkout(BaseModel):
    transactionId: UUID
    url: HttpUrl


class Callback(BaseModel):
    id: UUID
    status: str
    amount: Decimal = Field(gt=0, decimal_places=2, max_digits=16)
    currency: str


def headers() -> dict[str, str]:
    merchant, secret = os.environ["PLATEGA_MERCHANT"], os.environ["PLATEGA_SECRET"]
    if not merchant or not secret:
        raise RuntimeError("Platega is disabled")
    return {"X-MerchantId": merchant, "X-Secret": secret}


def checkout(order: UUID, minor: int, origin: str, client: httpx.Client) -> Checkout:
    """origin is a server setting, never a request header. Do not retry an ambiguous POST."""
    if not origin.startswith("https://") or not 0 < minor < 10**14:
        raise ValueError()
    body = {"paymentDetails": {"amount": minor / 100, "currency": "RUB"},
            "payload": str(order), "description": f"Заказ {order}",
            "return": f"{origin}/orders/{order}", "failedUrl": f"{origin}/orders/{order}"}
    r = client.post("https://api.payplatform.cc/v2/transaction/process", json=body,
                    headers=headers(), timeout=10, follow_redirects=False)
    result = Checkout.model_validate_json(r.raise_for_status().content)
    if result.url.scheme != "https":
        raise ValueError()
    return result


def accept(event: Callback, merchant: str, secret: str, client: httpx.Client) -> UUID:
    expected = headers()
    if not (compare_digest(merchant.encode(), expected["X-MerchantId"].encode()) &
            compare_digest(secret.encode(), expected["X-Secret"].encode())):
        raise PermissionError()
    if event.status != "CONFIRMED" or event.currency != "RUB":
        raise Conflict()  # route other events to their own state machines
    r = client.get(f"https://api.payplatform.cc/transaction/{event.id}", headers=expected,
                   timeout=6, follow_redirects=False)
    current = json.loads(r.raise_for_status().content, parse_float=Decimal)
    details = current["paymentDetails"]
    if (UUID(current["id"]), current["status"], details["amount"], details["currency"]) != (
            event.id, "CONFIRMED", event.amount, event.currency):
        raise Conflict()
    with engine.begin() as conn:
        return confirm(conn, event.id, int(event.amount * 100), event.currency)
