import { P, Subtitle1, Subtitle2 } from '@alienfast/ui/typo'
import { Link as MuiLink } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { Button } from '../button/Button.tsx'
import { SinglePurposeContainer } from '../single-purpose/SinglePurposeContainer.tsx'
import { SinglePurposeTitle } from '../single-purpose/SinglePurposeTitle.tsx'

export interface ErrorPageProps {
  error?: Error
  /** The id of the captured error report. With `onContactSupport`, it enables the support link. */
  eventId?: string
  pathname?: string
  /** Where the "go home" link leads; defaults to the site root, e.g. a tenant's own root. */
  homeHref?: string
  /** Called with `eventId` when the person asks to contact support about this error; the support link renders only when both are present. */
  onContactSupport?: (eventId: string) => void
}

export const ErrorPage = (props: ErrorPageProps) => {
  const { eventId, homeHref = '/', onContactSupport } = props
  const { t } = useTranslation('ErrorPage')

  // Use plain <a> links — full page reload is appropriate for error recovery,
  // and ErrorPage may render in contexts without an active provider tree.
  return (
    <SinglePurposeContainer inheritLayout={false}>
      <SinglePurposeTitle sx={{ textAlign: 'center' }}>{t('title')}</SinglePurposeTitle>
      <Subtitle1 color="textSecondary">{t('subtitle')}</Subtitle1>
      <Subtitle2>{t('refresh.text')}</Subtitle2>
      <Button variant="contained" color="primary" onClick={() => window.location.reload()}>
        {t('refresh.button')}
      </Button>
      <P>
        {t('or')} <MuiLink href={homeHref}>{t('goHome')}</MuiLink>
      </P>

      {eventId && onContactSupport && (
        <P color="textSecondary">
          {t('chat.text')}{' '}
          <MuiLink component="button" onClick={() => onContactSupport(eventId)}>
            {t('chat.link')}
          </MuiLink>
        </P>
      )}
    </SinglePurposeContainer>
  )
}
