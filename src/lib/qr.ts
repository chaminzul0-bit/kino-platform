import 'server-only'
import QRCode from 'qrcode'

const MAGIC: [string, string][] = [['iVBOR', 'png'], ['/9j/', 'jpeg'], ['R0lGOD', 'gif'], ['UklGR', 'webp'], ['PHN2Zy', 'svg+xml'], ['PD94bW', 'svg+xml']]

/** Gateway-ийн ирүүлсэн зургийг браузер уншдаг data URI болгоно. Танигдахгүй бол null. */
export function normalizeQrImage(raw: string | null | undefined): string | null {
  const value = raw?.trim()
  if (!value) return null
  if (/^https:\/\//.test(value)) return value
  const base64 = value.replace(/^(data:[^,]*,)+/, '').replace(/\s/g, '')
  const type = MAGIC.find(([head]) => base64.startsWith(head))?.[1]
  return type ? `data:image/${type};base64,${base64}` : null
}

/** QR-ийг QPay-ийн текстээс (EMV, 000201…) өөрсдөө зурна. Текст байхгүй бол ирсэн зургийг ашиглана. */
export async function qrDataUrl(invoice: { qrText?: string | null; qrImage?: string | null }): Promise<string | null> {
  const text = invoice.qrText?.trim()
  if (text?.startsWith('000201')) {
    const drawn = await QRCode.toDataURL(text, { width: 480, margin: 2, errorCorrectionLevel: 'M' }).catch(() => null)
    if (drawn) return drawn
  }
  const image = normalizeQrImage(invoice.qrImage)
  // Агуулгыг бичихгүй, зөвхөн хэлбэрийг тэмдэглэнэ
  if (!image) console.error('QR unavailable', { text: typeof invoice.qrText, textLength: text?.length ?? 0, image: typeof invoice.qrImage, imageLength: invoice.qrImage?.length ?? 0 })
  return image
}
