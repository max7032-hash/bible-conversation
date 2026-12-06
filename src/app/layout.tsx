import type { Metadata } from "next"
import type { ReactNode } from "react"
import { siteTitle } from "@/lib/site-title"
import "./globals.css"

export const metadata: Metadata = {
  title: siteTitle,
  description: "성경 말씀과 예수님의 가르침에 근거한 대화",
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  )
}
