import type { UseFieldConfig } from 'react-final-form'
import type { UseResolvedTextsConfig } from './useResolvedTexts.tsx'
import type { UseValidatorConfig } from './useValidator.tsx'

export interface ControlConfig
  extends Omit<UseFieldConfig, 'component'>,
    UseValidatorConfig,
    UseResolvedTextsConfig {}
