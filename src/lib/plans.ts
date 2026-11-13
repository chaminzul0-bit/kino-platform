// Үнийг багаараа тохиролцоод энд өөрчилнө. Үнийн хуудас эндээс автоматаар уншина.
export const PLANS = {
  month: { amount: 9900, days: 30, label: 'Сарын захиалга', unit: 'сар' },
  year: { amount: 99000, days: 365, label: 'Жилийн захиалга', unit: 'жил' },
} as const

export type PlanKey = keyof typeof PLANS

export const formatMNT = (n: number) => `${n.toLocaleString('en-US')}₮`
