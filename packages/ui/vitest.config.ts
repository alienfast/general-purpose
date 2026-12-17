import { mergeConfig } from 'vitest/config'
import { baseConfig, muiConfig } from '../../vitest.config.base.ts'

export default mergeConfig(baseConfig, muiConfig)
