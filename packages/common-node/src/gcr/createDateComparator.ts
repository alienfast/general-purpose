export const createDateComparator = (getDate: (o: any) => Date) => {
  return (aa: object, bb: object) => {
    const a = getDate(aa).getTime()
    const b = getDate(bb).getTime()

    // a < b
    if (a < b) {
      return -1
    }
    // a > b
    if (a > b) {
      return 1
    }
    // a must be equal to b
    return 0
  }
}
