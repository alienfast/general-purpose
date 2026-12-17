import * as os from 'node:os'

export const isOsx = () => os.type() === 'Darwin'
