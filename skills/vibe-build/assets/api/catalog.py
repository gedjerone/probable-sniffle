import logging
import os
import random
from threading import Lock

from cachetools import TTLCache
from pydantic import BaseModel, TypeAdapter, ValidationError
from redis import Redis, RedisError
from sqlalchemy import text

from db import engine


class Item(BaseModel):
    id: int
    title: str
    price_minor: int


items = TypeAdapter(list[Item])
key = "vibe:v1:catalog:public:ru:RUB"
local = TTLCache(maxsize=32, ttl=3)
lock = Lock()
shared = Redis.from_url(os.environ["REDIS_URL"], socket_connect_timeout=0.25,
                        socket_timeout=0.25) if os.getenv("REDIS_URL") else None


def catalog() -> list[Item]:
    # One public key; serialized fills avoid a stampede within this process.
    with lock:
        if key in local:
            return local[key]
        if shared:
            try:
                cached = shared.get(key)
                if cached:
                    local[key] = items.validate_json(cached)
                    return local[key]
            except (RedisError, ValidationError):
                logging.warning("Catalog cache unavailable")
        with engine.connect() as conn:
            rows = conn.execute(text("SELECT * FROM catalog ORDER BY id LIMIT 100")).mappings().all()
        local[key] = items.validate_python(rows)
        if shared:
            try:
                shared.set(key, items.dump_json(local[key]), ex=random.randint(20, 30))
            except RedisError:
                logging.warning("Catalog cache write failed")
        return local[key]


def invalidate_catalog() -> None:
    """Call after commit. Other processes expire their local copies in 3s."""
    with lock:
        local.pop(key, None)
        if shared:
            try:
                shared.delete(key)
            except RedisError:
                logging.warning("Catalog invalidation deferred to TTL")
