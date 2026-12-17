import { Field } from 'react-final-form'

export interface HiddenProps {
  name: string
}

export const Hidden = (props: HiddenProps) => {
  return <Field {...props}>{(renderProps) => <input {...renderProps.input} type="hidden" />}</Field>
}
