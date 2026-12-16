/** Лицензийн нутаг дэвсгэр: WORLDWIDE эсвэл "MN,KZ". Улсыг Vercel тодорхойлно; тодорхойгүй бол хязгаартай киног хаана. */
export function territoryAllows(territory: string | null | undefined, headers: Headers) {
  if (!territory || territory === 'WORLDWIDE') return true
  return territory.split(',').includes(headers.get('x-vercel-ip-country') ?? '')
}
