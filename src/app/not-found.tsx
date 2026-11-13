import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="font-display text-3xl font-bold">Хуудас олдсонгүй</h1>
      <p className="mt-3 text-mist">Линк буруу эсвэл кино хасагдсан байж магадгүй.</p>
      <Link href="/" className="btn btn-primary mt-6">
        Нүүр хуудас руу буцах
      </Link>
    </main>
  )
}
