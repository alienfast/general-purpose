/**
 * Asserts existence of a process.env variable
 *
 * @param name
 * @returns
 */
export function assertEnvVariable(name: string) {
  const value = process.env[name]
  if (!value?.length) {
    throw new Error(`Expected to find value for ENV variable ${name}`)
  }
  return value
}
