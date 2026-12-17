import type { UseValidatorConfig } from './useValidator.tsx'

export const pickUseValidatorConfig = <P extends UseValidatorConfig>(
  props: P,
): UseValidatorConfig => {
  const { name, schema } = props

  const picked: UseValidatorConfig = { name, schema }

  return picked
}
