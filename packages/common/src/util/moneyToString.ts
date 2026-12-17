export interface Amount {
  fractional: number
}
export interface Money1 extends Amount {
  currency: string
}

interface Options {
  skipCurrency?: boolean
  transform?: (fractional: number) => number
}
interface DefaultedOptions {
  skipCurrency: boolean
  transform: (fractional: number) => number
}

export function fractionalToWhole(fractional: number) {
  return fractional / 100
}

/**
 * Convert Money to string with options
 * @param money
 * @param options - skipCurrency, transform
 * @returns {string}
 */
export function moneyToString<M extends Money1 | Amount>(money: M, options: Options = {}) {
  const o: DefaultedOptions = Object.assign(
    { skipCurrency: true, transform: fractionalToWhole },
    options,
  )
  const { fractional } = money

  const whole = o.transform(fractional)

  // $10.01 USD
  const s = `$${whole}`
  if (o.skipCurrency) {
    return s
  }
  return `${s} ${String((money as Money1).currency || '')}`
}
