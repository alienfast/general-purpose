import { Logger } from '@alienfast/logger'
import { type ButtonBaseProps, Collapse } from '@mui/material'
import { usePathname } from 'next/navigation'
import type { ReactElement, ReactNode, Ref } from 'react'

import { matchesPathname } from '../navigation.ts'
import { useTenantNavigation } from '../TenantNavigation.ts'

const log = Logger.get('PathCollapse')

export interface PathCollapseProps {
  /**
   * Optional button will trigger opening overriding path matching
   */
  button?: ReactElement<ButtonBaseProps>
  children: ReactNode
  open?: boolean
  to?: string
  tenantName?: string
  ref?: Ref<HTMLSpanElement>
}

export const PathCollapse = (props: PathCollapseProps) => {
  // do not allow onClick to be passed through as it will close the drawer
  const { button, children, open, to, tenantName: tenantNameProp, ref } = props
  const pathname = usePathname()
  const { tenantName } = useTenantNavigation()
  const openCollapse =
    open || (to ? matchesPathname(false, pathname, to, tenantNameProp || tenantName) : false)
  // const [forceClose, setForceClose] = useState(false)
  log.debug(
    'render',
    'pathname:',
    pathname,
    'open:',
    open,
    'tenantName:',
    tenantNameProp,
    'to:',
    to,
    'openCollapse:',
    openCollapse,
    // 'forceClose:',
    // forceClose,
  )
  /* this forceClose was really buggy, and not sure we ever need it so omitting it for now
        cloneElement(button, {
          onClick: () => setForceClose(!forceClose),
        })

        in={!forceClose && openCollapse}
      */
  return (
    <span ref={ref}>
      {button}
      <Collapse in={openCollapse} timeout="auto" unmountOnExit sx={{ ml: 2 }}>
        {children}
      </Collapse>
    </span>
  )
}
