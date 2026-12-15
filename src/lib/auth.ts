/** Зөвхөн өөрийн сайтын замыг зөвшөөрнө (гадны сайт руу шилжүүлэхээс хамгаална). */
export function safeNext(next: unknown): string {
  return typeof next === 'string' && /^\/(?![/\\])[^\\\u0000-\u001f]*$/.test(next) ? next : '/'
}

export const MIN_PASSWORD = 8

export type OAuthProvider = 'google' | 'facebook'
export const PROVIDERS: Record<OAuthProvider, string> = { google: 'Google', facebook: 'Facebook' }

/** 8 оронтой Монгол дугаар эсвэл олон улсын (+) дугаарыг E.164 болгоно. Буруу бол null. */
export function normalizePhone(input: string): string | null {
  const s = input.replace(/[\s()-]/g, '')
  if (/^[5-9]\d{7}$/.test(s)) return `+976${s}`
  if (/^976[5-9]\d{7}$/.test(s)) return `+${s}`
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : null
}

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'Имэйл эсвэл нууц үг буруу байна.',
  email_not_confirmed: 'Имэйл хаягаа баталгаажуулаагүй байна. Имэйлээр ирсэн линк дээр дарна уу.',
  email_address_invalid: 'Имэйл хаяг буруу байна.',
  email_address_not_authorized: 'Энэ хаяг руу имэйл илгээх боломжгүй байна. Өөр аргаар нэвтэрнэ үү.',
  user_already_exists: 'Ийм бүртгэл аль хэдийн байна. Нэвтэрнэ үү.',
  email_exists: 'Энэ имэйл өөр бүртгэлд холбогдсон байна.',
  phone_exists: 'Энэ дугаар өөр бүртгэлд холбогдсон байна.',
  weak_password: `Нууц үг сул байна. Дор хаяж ${MIN_PASSWORD} тэмдэгт, таахад хэцүү нууц үг сонгоно уу.`,
  same_password: 'Шинэ нууц үг хуучнаасаа өөр байх ёстой.',
  otp_expired: 'Код эсвэл линк буруу, эсвэл хугацаа нь дууссан байна. Шинээр аваарай.',
  over_email_send_rate_limit: 'Хэт олон имэйл илгээсэн байна. Түр хүлээгээд дахин оролдоно уу.',
  over_sms_send_rate_limit: 'Хэт олон SMS илгээсэн байна. Түр хүлээгээд дахин оролдоно уу.',
  over_request_rate_limit: 'Хэт олон удаа оролдлоо. Түр хүлээгээд дахин оролдоно уу.',
  sms_send_failed: 'SMS илгээж чадсангүй. Дугаараа шалгаад дахин оролдоно уу.',
  phone_provider_disabled: 'Утсаар нэвтрэх үйлчилгээ түр ажиллахгүй байна. Өөр аргаар нэвтэрнэ үү.',
  email_provider_disabled: 'Имэйлээр нэвтрэх үйлчилгээ түр ажиллахгүй байна.',
  provider_disabled: 'Энэ нэвтрэх арга түр ажиллахгүй байна. Өөр аргаар нэвтэрнэ үү.',
  signup_disabled: 'Шинэ бүртгэл түр хаалттай байна.',
  user_banned: 'Энэ бүртгэл түр хаагдсан байна.',
  identity_already_exists: 'Энэ данс өөр хэрэглэгчийн бүртгэлд холбогдсон байна.',
  manual_linking_disabled: 'Данс холбох үйлчилгээ түр ажиллахгүй байна.',
  single_identity_not_deletable: 'Цорын ганц нэвтрэх аргыг салгах боломжгүй.',
  reauthentication_needed: 'Аюулгүй байдлын үүднээс гараад дахин нэвтэрсний дараа оролдоно уу.',
  access_denied: 'Нэвтрэхийг цуцаллаа.',
  link: 'Линк хүчингүй эсвэл хугацаа нь дууссан байна. Хүсэлт илгээсэн хөтөч дээрээ нээнэ үү, эсвэл шинэ линк аваарай.',
}

export const authMessage = (code: string | null | undefined) =>
  (code && Object.hasOwn(MESSAGES, code) && MESSAGES[code]) || 'Алдаа гарлаа. Интернэтээ шалгаад дахин оролдоно уу.'
