import { Button, type ButtonProps } from '@alienfast/ui/button/Button'
import { FormSpy, useForm } from 'react-final-form'
import { useTranslation } from 'react-i18next'

export interface CancelProps extends ButtonProps {}

const FormCancel = (props: CancelProps) => {
  const { children, color = 'inherit', ...rest } = props
  const { t } = useTranslation('common')
  return (
    <FormSpy subscription={{ submitting: true }}>
      {({ submitting }) => (
        <Button color={color} disabled={submitting} {...rest}>
          {children || t('cancel')}
        </Button>
      )}
    </FormSpy>
  )
}

const PlainCancel = (props: CancelProps) => {
  const { children, color = 'inherit', ...rest } = props
  const { t } = useTranslation('common')
  return (
    <Button color={color} {...rest}>
      {children || t('cancel')}
    </Button>
  )
}

export const Cancel = (props: CancelProps) => {
  try {
    // biome-ignore lint/correctness/useHookAtTopLevel: useForm is always called — try/catch detects missing form context, not conditional execution
    useForm('Cancel')
    return <FormCancel {...props} />
  } catch {
    return <PlainCancel {...props} />
  }
}
