import "./globals.css"
import type { ReactNode } from "react"

export const metadata = { title: "Тираж", icons: {icon:"/mark.svg"} }
export default function Layout({ children }: {children: ReactNode}) {
  return <html lang="ru"><body>{children}</body></html>
}
