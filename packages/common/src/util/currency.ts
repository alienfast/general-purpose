const formatter = new Intl.NumberFormat('en-US', {
  currency: 'USD',
  style: 'currency',
})

const formatterNoDecimals = new Intl.NumberFormat('en-US', {
  currency: 'USD',
  maximumFractionDigits: 0,
  style: 'currency',
})

/**
 * Format a number as USD currency
 * @example currency(1234.56) // "$1,234.56"
 */
export function currency(value: number): string {
  return formatter.format(value)
}

/**
 * Format a number as USD currency without decimal places (for axis labels)
 * @example currencyAxis(1234.56) // "$1,235"
 */
export function currencyAxis(value: number): string {
  return formatterNoDecimals.format(value)
}

const formatterCompact = new Intl.NumberFormat('en-US', {
  currency: 'USD',
  maximumFractionDigits: 1,
  notation: 'compact',
  style: 'currency',
})

/**
 * Format a number as compact USD currency for large values
 * @example currencyCompact(1061996426) // "$1.1B"
 * @example currencyCompact(565805252) // "$565.8M"
 */
export function currencyCompact(value: number): string {
  return formatterCompact.format(value)
}
