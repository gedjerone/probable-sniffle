# Пример: ключ создаётся на намерение

Клиент Next.js сохраняет ID до однозначного результата. Отдельная корзина, аккаунт, версия заказа или изменение содержимого — отдельное намерение; перед новым списанием сверить зависший заказ. Хранить в sessionStorage только непрозрачный ключ, без персональных данных. На выходе очистить. При таймауте, 5xx или неясном результате не сбрасывать. Если 409 — выяснить конфликт, не повторять автоматически.

```ts
export async function submit(orderId: string, version: number) {
  const slot = `submit:${orderId}:${version}`
  const id = sessionStorage.getItem(slot) ?? crypto.randomUUID()
  sessionStorage.setItem(slot, id)
  const r = await fetch(`/api/orders/${orderId}/submit`, {
    method: "POST",
    headers: { "Content-Type":"application/json", "Idempotency-Key":id },
    body: JSON.stringify({version}),
    signal: AbortSignal.timeout(10_000),
  })
  if (!r.ok) throw new Error(`Не подтверждено: ${r.status}`)
  const result: unknown = await r.json()
  // Сброс после подтверждённого перехода заказа, а не до навигации.
  return result
}
```

Для cookie-авторизации добавь принятый в проекте CSRF-токен и проверку Origin. В FastAPI: обязательный `key: Annotated[UUID, Header(alias="Idempotency-Key")]`, валидированный body, отдельный dependency пользователя. Эскиз использования `api/db.py` в авторизованном маршруте (операции ACL и доменная команда реализуются в проекте):

```python
with engine.begin() as conn:
    check_owner(conn, actor, order_id)
    scope = json.dumps([str(actor.tenant), str(actor.id), "POST", "submit-v1", str(order_id)])
    result = once(conn, scope, key, body.model_dump(mode="json"),
                  lambda c: submit_and_enqueue(c, order_id, body.version))
return JSONResponse(result["body"], status_code=result["status"])
```

`submit_and_enqueue` условно меняет статус, проверяет версию, резервирует товар и пишет одно задание с уникальным бизнес-ключом. Не выполняет HTTP. При Conflict откатить транзакцию до возврата 409. Для 202 клиент опрашивает тот же order_id, не создаёт вторую попытку.
