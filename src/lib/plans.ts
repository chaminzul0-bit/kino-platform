// Багц, үнийн ганц эх сурвалж. Сервер (api/qpay/create) үнийг эндээс авна, браузераас хэзээ ч авахгүй.
export const PLANS = {
  month: { amount: 12999, days: 30, label: '1 сарын Premium', unit: '1 сар' },
  half: { amount: 35999, days: 180, label: '6 сарын Premium', unit: '6 сар' },
  year: { amount: 55999, days: 365, label: '1 жилийн Premium', unit: '1 жил' },
} as const

export type PlanKey = keyof typeof PLANS

/** Нэг киноны үнэ. Админ тухайн кинонд өөр үнэ (films.price) оруулсан бол түүнийг ашиглана. */
export const FILM_PRICE = 4999
export const filmPrice = (film: { price: number | null }) => film.price ?? FILM_PRICE

export const formatMNT = (n: number) => `${n.toLocaleString('en-US')}₮`
