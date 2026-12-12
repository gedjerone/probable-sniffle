import os
import pytest
import catalog


@pytest.mark.skipif(os.getenv("VIBE_TEST_DB") != "disposable" or not catalog.shared,
                    reason="requires scratch DB + Redis")
def test_cache_hierarchy():
    catalog.invalidate_catalog()
    initial = catalog.catalog()
    assert initial and catalog.shared.ttl(catalog.key) > 0
    catalog.local.clear()
    assert catalog.catalog() == initial
    catalog.shared.set(catalog.key, "not json", ex=10)
    assert catalog.catalog() == initial
    catalog.local.clear()
    assert catalog.catalog() == initial
    catalog.invalidate_catalog()
    assert not catalog.local and not catalog.shared.exists(catalog.key)
