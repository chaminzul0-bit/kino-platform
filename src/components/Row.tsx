import Link from 'next/link'
import { Children } from 'react'

export default function Row({
  title,
  href,
  children,
}: {
  title: string
  href?: string
  children: React.ReactNode
}) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="font-display text-base font-bold uppercase tracking-wide sm:text-lg">{title}</h2>
        {href && (
          <Link href={href} className="text-sm text-felt/70 hover:text-gold">
            Бүгдийг харах
          </Link>
        )}
      </div>
      <ul className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 pt-1 sm:mx-0 sm:scroll-px-0 sm:gap-4 sm:px-0">
        {Children.map(children, (child) => (
          <li className="w-[34vw] max-w-44 shrink-0 snap-start sm:w-40 lg:w-44">{child}</li>
        ))}
      </ul>
    </section>
  )
}
