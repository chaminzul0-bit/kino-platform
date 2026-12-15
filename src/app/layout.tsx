import type { Metadata, Viewport } from 'next'
import { Analytics } from '@vercel/analytics/next'
import Header from '@/components/Header'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? 'http://localhost:3000'),
  title: {
    default: 'Үзмэр — Монгол дубляжтай богино кино',
    template: '%s · Үзмэр',
  },
  description: 'Дэлхийн шилдэг богино кинонууд Монгол дуу оруулга, хадмалтай.',
}

export const viewport: Viewport = {
  themeColor: '#110A0B',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="mn">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Golos+Text:wght@400;500;600;700&family=Unbounded:wght@500;700;800;900&display=swap&subset=cyrillic,cyrillic-ext"
        />
      </head>
      <body className="min-h-screen flex flex-col">
        <Header />
        <div className="flex-1 pt-16 sm:pt-20">{children}</div>
        <footer className="mt-16 border-t border-ridge/60 pb-24 pt-8 text-sm text-mist md:pb-8">
          <div className="mx-auto flex max-w-7xl flex-wrap gap-x-6 gap-y-2 px-4 sm:px-10">
            <span>© {new Date().getFullYear()} Үзмэр</span>
            <a href="/credits" className="hover:text-felt">Кредит ба лиценз</a>
            <a href="/terms" className="hover:text-felt">Үйлчилгээний нөхцөл</a>
            <a href="/privacy" className="hover:text-felt">Нууцлал</a>
          </div>
        </footer>
        <Analytics />
      </body>
    </html>
  )
}
