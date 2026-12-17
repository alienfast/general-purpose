/**
 * Narrows a DOM lookup in a story play from `T | null` to `T`, throwing a message that names what was expected. A bare `!` or `as` would let a missing node
 * surface later as "cannot read properties of null" at an unrelated line; this fails at the lookup, with the description of the element the play needed.
 */
export const requireElement = <T extends Element>(
  el: T | null | undefined,
  description: string,
): T => {
  if (el == null) throw new Error(`expected ${description} to render`)
  return el
}
