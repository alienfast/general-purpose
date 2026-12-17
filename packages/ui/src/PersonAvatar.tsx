import type { ExtendMui } from '@alienfast/ui/ExtendMui'
import PersonOutlined from '@mui/icons-material/PersonOutlined'
import { Avatar, type AvatarProps } from '@mui/material'

interface PersonAvatarProps extends Omit<ExtendMui<AvatarProps>, 'sx'> {
  'aria-label'?: string
  type?: 'icon' | 'letter' | 'initials'
  person: { firstName?: string | null; lastName?: string | null }
  size?: 20 | 36 | 60
}

function getLetter(name?: string | null) {
  return name?.charAt(0).toUpperCase() ?? null
}

export function PersonAvatar(props: PersonAvatarProps) {
  const {
    'aria-label': ariaLabelProp,
    type = 'initials',
    person,
    size,
    style: styleProp,
    ...rest
  } = props
  const { firstName, lastName } = person

  const label = ariaLabelProp || `${firstName ?? ''} ${lastName ?? ''}`.trim()

  const sizeStyle =
    size !== undefined ? { fontSize: size / 2, height: size, width: size } : undefined

  const avatarProps = {
    ...rest,
    'aria-label': label,
    role: 'img',
    style: sizeStyle || styleProp ? { ...sizeStyle, ...styleProp } : undefined,
    sx: { bgcolor: 'text.disabled' },
    title: label,
  }

  if (type === 'icon') {
    return (
      <Avatar {...avatarProps}>
        <PersonOutlined aria-hidden sx={{ fontSize: 'inherit' }} />
      </Avatar>
    )
  }

  if (type === 'letter') {
    const letter = getLetter(firstName) || getLetter(lastName)
    return (
      <Avatar {...avatarProps}>
        <span aria-hidden="true">{letter}</span>
      </Avatar>
    )
  }

  const initials = `${getLetter(firstName) ?? ''}${getLetter(lastName) ?? ''}`
  return (
    <Avatar {...avatarProps}>
      <span aria-hidden="true">{initials}</span>
    </Avatar>
  )
}
