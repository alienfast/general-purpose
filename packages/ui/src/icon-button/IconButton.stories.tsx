import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { P } from '@alienfast/ui/typo'
import { IconButton, type IconButtonProps } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { Fragment } from 'react'
import {
  AddIconButton,
  ClearIconButton,
  DeleteIconButton,
  EditIconButton,
  EditPhotoIconButton,
} from './index.ts'

const meta: Meta<typeof IconButton> = {
  component: IconButton,
  parameters: Chromatic.options('xs', { delay: 500 }),
  title: 'ui/IconButton',
}
export default meta
type Story = StoryObj<typeof IconButton>

const allColors: Array<IconButtonProps['color']> = ['default', 'primary', 'secondary', 'inherit']

export const Colors: Story = () => (
  <div>
    {allColors.map((color) => (
      <Fragment key={String(color)}>
        <P>{color}</P>
        <AddIconButton id={String(color)} onClick={() => {}} color={color} />
        &nbsp;
        <ClearIconButton id={String(color)} onClick={() => {}} color={color} />
        &nbsp;
        <DeleteIconButton id={String(color)} onClick={() => {}} color={color} />
        &nbsp;
        <EditIconButton id={String(color)} onClick={() => {}} color={color} />
        &nbsp;
        <EditPhotoIconButton id={String(color)} onClick={() => {}} color={color} />
        <br />
        <br />
      </Fragment>
    ))}
  </div>
)

Colors.storyName = 'colors'

export const HoverOnly: Story = () => (
  <div>
    {allColors.map((color) => (
      <Fragment key={color}>
        <P>{color}</P>
        <AddIconButton id={String(color)} onClick={() => {}} color={color} hoverOnly />
        &nbsp;
        <ClearIconButton id={String(color)} onClick={() => {}} color={color} hoverOnly />
        &nbsp;
        <DeleteIconButton id={String(color)} onClick={() => {}} color={color} hoverOnly />
        &nbsp;
        <EditIconButton id={String(color)} onClick={() => {}} color={color} hoverOnly />
        &nbsp;
        <EditPhotoIconButton id={String(color)} onClick={() => {}} color={color} hoverOnly />
        <br />
        <br />
      </Fragment>
    ))}
  </div>
)

HoverOnly.storyName = 'hoverOnly'
