export type PriceFormatter = (price: string) => string

/**
 * Currencies with whole-number prices, written as "6000 ֏". These are formatted here, not by
 * Intl: browsers differ (Chrome has no Armenian number formats and shows "֏6,000").
 */
const WHOLE_NUMBER_SIGNS: Record<string, string> = { AMD: '֏', RUB: '₽' }

const NBSP = ' '

/** "6000" in Armenian (groups only from 5 digits), "6 000" in Russian, "6,000" in English. */
function groupDigits(amount: number, locale: string): string {
  const digits = String(Math.round(Math.abs(amount)))
  const language = locale.slice(0, 2)
  if (language === 'hy' && digits.length <= 4) return (amount < 0 ? '-' : '') + digits
  const separator = language === 'en' ? ',' : NBSP
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, separator)
  return (amount < 0 ? '-' : '') + grouped
}

/**
 * Formats API decimal strings ("6000.00") in the shop's currency and the visitor's
 * language: "6000 ֏" (hy), "6,000 ֏" (en), "6 000 ֏" (ru); other currencies via Intl ("$24.00").
 */
export function createPriceFormatter(currency: string, locale = 'en-US'): PriceFormatter {
  const sign = WHOLE_NUMBER_SIGNS[currency]
  let formatter: Intl.NumberFormat | null = null
  if (!sign) {
    try {
      formatter = new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'narrowSymbol' })
    } catch {
      // Unknown currency code: fall back to "24.00 XYZ".
    }
  }
  return (price) => {
    const amount = Number(price)
    if (!Number.isFinite(amount)) return price
    if (sign) return `${groupDigits(amount, locale)}${NBSP}${sign}`
    if (formatter) return formatter.format(amount)
    return `${amount.toFixed(2)} ${currency}`
  }
}
