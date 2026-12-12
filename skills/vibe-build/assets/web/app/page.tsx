import { Shop, Plans, Mini } from "./widgets"
import type { operations } from "@/lib/contract"

export const dynamic = "force-dynamic"
const titles = {
  shop: "Малые издания", landing: "Печать малых серий", saas: "План для редакции",
  admin: "Каталог изданий", mini: "Моя подборка", bot: "Бот издательства",
}

export default async function Page() {
  const profile = (process.env.PROFILE ?? "shop") as keyof typeof titles
  const api = process.env.INTERNAL_API ?? "http://127.0.0.1:8000"
  const response = await fetch(`${api}/api/items`, {cache:"no-store",signal:AbortSignal.timeout(4000)})
  if (!response.ok) throw Error("Catalog unavailable")
  const rows: operations["catalog"]["responses"][200]["content"]["application/json"] = await response.json()
  return <main className="mx-auto max-w-5xl px-6 py-10 md:py-16">
    <header className="flex items-center justify-between border-b border-border pb-5">
      <strong className="text-xl tracking-tight">Тираж.</strong>
      <span className="text-sm text-muted-foreground">Демонстрация</span>
    </header>
    <h1 className="mt-14 mb-10 font-serif text-5xl tracking-tight sm:text-7xl">{titles[profile]}</h1>
    {profile==="landing" && <article className="max-w-xl space-y-6 text-xl">
      <p>Печатаем книги, открытки и постеры от одного экземпляра. Выберите формат для своего проекта.</p>
      <details><summary className="cursor-pointer">Что можно напечатать?</summary>
      <p className="py-3">{rows.map(item=>item.title).join(" · ")}</p></details>
    </article>}
    {profile==="shop" && <Shop rows={rows}/>}
    {profile==="saas" && <Plans/>}
    {profile==="admin" && <table className="w-full text-left"><caption>Просмотр публичных данных</caption>
      <thead><tr><th>Код</th><th>Название</th><th>Цена</th></tr></thead>
      <tbody>{rows.map(item=><tr key={item.id} className="border-t border-border">
        <td>{item.id}</td><td className="py-4">{item.title}</td><td>{item.price_minor/100} ₽</td>
      </tr>)}</tbody></table>}
    {profile==="mini" && <><Mini/><Shop rows={rows}/></>}
    {profile==="bot" && <p>Откройте подключённого бота в Telegram и отправьте <code>/start</code>.</p>}
  </main>
}
