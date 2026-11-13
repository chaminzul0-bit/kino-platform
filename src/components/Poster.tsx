/* eslint-disable @next/next/no-img-element */

// Постер зураггүй кинонд нэрээр нь өвөрмөц үсэглэлийн постер үүсгэнэ (улаан, шарын хослолууд).
const PALETTES = [
  ['#E4262F', '#FFF3E6'],
  ['#FFC83D', '#110A0B'],
  ['#2A1517', '#FFC83D'],
  ['#FFF3E6', '#E4262F'],
  ['#8E1218', '#FFC83D'],
  ['#F2762E', '#110A0B'],
]

function hash(s: string) {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h
}

type Props = {
  title: string
  src: string | null
  className?: string
  size?: 'sm' | 'lg'
}

export default function Poster({ title, src, className = '', size = 'sm' }: Props) {
  if (src) {
    return (
      <img
        src={src}
        alt={title}
        loading="lazy"
        className={`aspect-[2/3] w-full rounded-md object-cover ${className}`}
      />
    )
  }
  const h = hash(title)
  const [bg, fg] = PALETTES[h % PALETTES.length]
  const angle = (h % 5) * 18 - 36
  // Урт үгийг дундуур нь тасалдаггүй байхаар үсгийн хэмжээг үгийн уртаар тохируулна
  const longest = Math.max(...title.split(/\s+/).map((w) => w.length))
  const scale = longest > 9 ? 'tight' : longest > 6 ? 'mid' : 'wide'
  const sizes = {
    lg: { wide: 'text-4xl sm:text-5xl', mid: 'text-3xl sm:text-4xl', tight: 'text-2xl sm:text-3xl' },
    sm: { wide: 'text-lg sm:text-xl', mid: 'text-base sm:text-lg', tight: 'text-sm sm:text-base' },
  }[size][scale]
  return (
    <div
      role="img"
      aria-label={title}
      className={`relative aspect-[2/3] w-full overflow-hidden rounded-md ${className}`}
      style={{ background: bg, color: fg }}
    >
      <div
        className="absolute -inset-1/2 opacity-15"
        style={{
          background: `repeating-linear-gradient(${angle}deg, currentColor 0 2px, transparent 2px 22px)`,
        }}
      />
      <span className={`absolute inset-x-3 bottom-3 font-display font-extrabold uppercase leading-[0.95] ${sizes}`}>
        {title}
      </span>
    </div>
  )
}
