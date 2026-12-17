import type { ModalProps } from '@mui/material/Modal'
import type { ComponentType } from 'react'

export interface ComposableComponents {
  type: 'Card' | 'Dialog'
  // FIXME: JSX element type 'Root' does not have any construct or call signatures.
  Actions: ComponentType<any> // DialogActionsProps> | ComponentType<CardActionsProps>
  Content: ComponentType<any> // DialogContentProps> | ComponentType<CardContentProps>
  ContentError: ComponentType<any> // DialogContentProps> | ComponentType<CardContentProps>
  Header: ComponentType<any> // DialogHeaderProps> | ComponentType<CardHeaderProps>
  Root: ComponentType<any> // DialogProps> | ComponentType<CardProps>
}

export interface WithComposableComponents {
  components: ComposableComponents
  /**
   * ambiguous dialog props - don't like it but it's what we have for now.
   */
  open?: ModalProps['open']
  onClose?: ModalProps['onClose']
}
