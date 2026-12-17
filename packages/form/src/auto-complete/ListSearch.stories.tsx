// This is basically the autocomplete test but with search styling
import { Stack } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'

import { Form } from '../Form.tsx'
import { FormValue, listSearchMeta } from './ListSearch.stories.shared.tsx'
import { ListSearch } from './ListSearch.tsx'

const meta = {
  ...listSearchMeta,
  title: 'form/AutoComplete/ListSearch',
} satisfies Meta<typeof ListSearch>
export default meta
type Story = StoryObj<typeof ListSearch>

export const Basic: Story = {
  render: (args) => (
    <Form>
      <Stack spacing={1}>
        <FormValue />
        <ListSearch {...args} />
      </Stack>
    </Form>
  ),
}

export const Prefilled: Story = {
  render: (args) => (
    <Form model={{ colorSearch: 'green' }}>
      <Stack spacing={1}>
        <FormValue />
        <ListSearch {...args} />
      </Stack>
    </Form>
  ),
}
