"use client"
import { useState } from "react"
import Script from "next/script"
import { Switch } from "radix-ui"
import { Plus, Minus } from "lucide-react"
import type { components } from "@/lib/contract"

export function Shop({rows}:{rows:components["schemas"]["Item"][]}) {
  const [cart, setCart] = useState<Record<number,number>>({})
  const total = rows.reduce((sum,row)=>sum+(cart[row.id]??0)*row.price_minor,0)
  return <section>
    {rows.map(({title,id,price_minor})=><div key={id} className="flex flex-wrap items-center gap-3 border-t border-border py-5">
      <h2 className="mr-auto text-xl">{title}</h2><span>{price_minor/100} ₽</span>
      <button className="p-3" aria-label={`Убрать: ${title}`} disabled={!cart[id]}
        onClick={()=>setCart(c=>({...c,[id]:Math.max(0,c[id]-1)}))}><Minus size={18}/></button>
      <span>{cart[id]??0}</span>
      <button className="rounded-full bg-primary p-3 text-primary-foreground" aria-label={`Добавить: ${title}`}
        onClick={()=>setCart(c=>({...c,[id]:(c[id]??0)+1}))}><Plus size={18}/></button>
    </div>)}
    <output className="mt-4 block text-right text-2xl">Итого: {total/100} ₽</output>
  </section>
}

export function Plans() {
  const [year,setYear] = useState(false)
  return <section>
    <label className="flex items-center gap-4">Оплата за год
      <Switch.Root checked={year} onCheckedChange={setYear} className="rounded-full bg-muted-foreground p-1 data-[state=checked]:bg-primary">
        <Switch.Thumb className="mr-6 block size-5 rounded-full bg-white data-[state=checked]:translate-x-6"/>
      </Switch.Root>
    </label>
    <output className="mt-8 block text-3xl">{year?"9 900 ₽ / год":"990 ₽ / месяц"}</output>
  </section>
}

export function Mini() {
  const [message,setMessage] = useState("Откройте подборку через Telegram.")
  async function launch() {
    const app = (window as Window & {Telegram?:{WebApp?:{initData:string;ready():void}}}).Telegram?.WebApp
    if (!app?.initData) return
    app.ready()
    try {
      const r=await fetch("/api/telegram/viewer",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({init_data:app.initData})})
      if (!r.ok) throw Error()
      const body:components["schemas"]["Viewer"]=await r.json()
      setMessage(`Здравствуйте, ${body.first_name}!`)
    } catch {setMessage("Не удалось проверить вход. Откройте приложение заново.")}
  }
  return <><Script src="https://telegram.org/js/telegram-web-app.js?65" onReady={()=>{void launch()}}/><p className="mb-6">{message}</p></>
}
