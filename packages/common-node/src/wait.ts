export function wait(timeout: number) {
  const value = null
  return new Promise((resolve: (value: unknown) => void) => {
    setTimeout(() => {
      resolve(value)
    }, timeout)
  })
}
