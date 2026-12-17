/**
 * The TZ lever for the node-env date tests: `process.env.TZ` is what moves the local calendar day inside a vitest
 * worker, and both date modules have to be swept across offsets to mean anything.
 *
 * Deliberately a sibling module rather than an entry in `@alienfast/form/test`: that barrel is bundled into browser
 * stories, where `process.env` does not exist. Nothing outside a `*.test.ts` should import this.
 */

const ORIGINAL_TZ = process.env.TZ

// process.env.TZ is unset on some machines — reassigning ORIGINAL_TZ (undefined) would coerce to the literal
// string 'undefined', which Intl/dayjs then resolve as a real (bogus) zone name instead of "no TZ override".
export const restoreTimeZone = () => {
  if (ORIGINAL_TZ === undefined) delete process.env.TZ
  else process.env.TZ = ORIGINAL_TZ
}

export const withTimeZone = (tz: string, run: () => void) => {
  try {
    process.env.TZ = tz
    run()
  } finally {
    restoreTimeZone()
  }
}
