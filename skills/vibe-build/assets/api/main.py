import json
import os
from datetime import datetime, timezone
from typing import Literal

from aiogram.utils.web_app import safe_parse_webapp_init_data
from fastapi import FastAPI, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import text

from catalog import Item, catalog
from db import engine

app = FastAPI(title="VibeKit", version="1.0.0", docs_url=None, redoc_url=None)


class Health(BaseModel):
    status: Literal["ok"]


@app.get("/api/health", operation_id="health", tags=["service"])
def health() -> Health:
    with engine.connect() as conn:
        conn.execute(text("SELECT 1 FROM catalog LIMIT 1"))
    return Health(status="ok")


@app.get("/api/items", operation_id="catalog", tags=["public"])
def get_items() -> list[Item]:
    """Public preview only. Recalculate actual prices in the checkout transaction."""
    return catalog()


class Launch(BaseModel):
    init_data: str = Field(min_length=10, max_length=8192)


class Viewer(BaseModel):
    first_name: str


@app.post("/api/telegram/viewer", operation_id="viewer", tags=["telegram"],
          responses={401: {"description": "Invalid or expired launch"}, 503: {"description": "Disabled"}})
def viewer(launch: Launch, response: Response) -> Viewer:
    """Verify Mini App launch data. Read-only; does not issue a session."""
    token = os.getenv("BOT_TOKEN")
    if not token:
        raise HTTPException(503, "Telegram disabled")
    try:
        data = safe_parse_webapp_init_data(token=token, init_data=launch.init_data)
        age = (datetime.now(timezone.utc) - data.auth_date).total_seconds()
        if not data.user or not -30 <= age <= 300:
            raise ValueError()
    except (ValueError, KeyError, TypeError):
        raise HTTPException(401, "Invalid launch") from None
    response.headers["Cache-Control"] = "no-store"
    return Viewer(first_name=data.user.first_name)


if __name__ == "__main__":
    print(json.dumps(app.openapi(), ensure_ascii=True, indent=2, sort_keys=True))
