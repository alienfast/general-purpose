export function isBlank(s: unknown) {
  return s === undefined || s === null || (typeof s === 'string' && s.length < 1)
}
