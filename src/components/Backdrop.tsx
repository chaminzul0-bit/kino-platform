/* eslint-disable @next/next/no-img-element */

// Hero-ийн дэвсгэр: backdrop_url (16:9 кадр) байвал түүнийг, үгүй бол постерыг (том дэлгэцэд бүдгэрүүлж),
// аль аль нь үгүй бол улаан-шар гэрлийн туяа дээр киноны нэрийг том хүрээтэй үсгээр бичнэ.
export default function Backdrop({
  title,
  backdrop,
  poster,
}: {
  title: string
  backdrop: string | null
  poster: string | null
}) {
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden">
      {backdrop ? (
        <img src={backdrop} alt="" className="h-full w-full object-cover object-[70%_center]" />
      ) : poster ? (
        <img src={poster} alt="" className="h-full w-full object-cover object-top opacity-70 sm:scale-110 sm:opacity-60 sm:blur-2xl" />
      ) : (
        <div className="backdrop-glow h-full w-full">
          <span className="backdrop-type absolute -right-[4vw] top-[8%] max-w-[90vw] text-right font-display text-[22vw] font-extrabold uppercase leading-[0.85] sm:text-[16vw]">
            {title}
          </span>
        </div>
      )}
      {/* Бичвэр уншигдахаар зүүн ба доод талыг харлуулна */}
      <div className="absolute inset-0 bg-gradient-to-r from-night via-night/55 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-night via-night/10 to-night/40" />
    </div>
  )
}
