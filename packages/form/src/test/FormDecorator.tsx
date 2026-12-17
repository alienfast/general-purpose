import type { Decorator } from '@storybook/nextjs-vite'

import { Form } from '../Form.tsx'

export const FormDecorator: Decorator = (story) => <Form>{story()}</Form>
