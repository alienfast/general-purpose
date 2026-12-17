/** biome-ignore-all lint/style/useComponentExportOnlyModules: . */
import { Logger } from '@alienfast/logger'
import { Box, Button, Skeleton, type SxProps, type Theme } from '@mui/material'
import {
  Component,
  type ErrorInfo,
  type ReactElement,
  type ReactNode,
  Suspense as ReactSuspense,
} from 'react'
import { AlertContent } from './AlertContent.tsx'
import { BORDER_RADIUS } from './themeTokens.ts'
import { B2, Caption } from './typo/index.tsx'

const log = Logger.get('Suspense')

const EMPTY_SX: SxProps<Theme> = {}
const EMPTY_FALLBACK_PROPS: SuspenseFallbackProps = {}
const EMPTY_ERROR_PROPS: ErrorBoundaryProps = {}

// =============================================================================
// Types
// =============================================================================

export interface SuspenseFallbackProps {
  /** Custom loading text */
  loadingText?: string
  /** Number of skeleton lines to show */
  lines?: number
  /** Animation variant */
  animation?: 'pulse' | 'wave' | false
  /** Custom height for skeleton */
  height?: number | string
  /** Custom styles */
  sx?: SxProps<Theme>
}

export interface SuspenseProps {
  /** Content to render when not suspended */
  children: ReactNode
  /** Custom fallback component, defaults to skeleton loader */
  fallback?: ReactElement
  /** Props for the default fallback skeleton */
  fallbackProps?: SuspenseFallbackProps
  /** Boundary name for debugging */
  name?: string
  /** Enable error boundary integration */
  enableErrorBoundary?: boolean
  /** Custom error fallback component */
  errorFallback?: ReactElement | ((error: Error, retry: () => void) => ReactElement)
  /** Error boundary props */
  errorBoundaryProps?: ErrorBoundaryProps
}

export interface ErrorBoundaryProps {
  /** Custom error message */
  title?: string
  /** Custom subtitle */
  subtitle?: string
  /** Show error details */
  showDetails?: boolean
  /** Custom retry button text */
  retryText?: string
  /** Custom styles */
  sx?: SxProps<Theme>
  /** Callback when error occurs */
  onError?: (error: Error, errorInfo: ErrorInfo) => void
}

export interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
  errorInfo: ErrorInfo | null
}

// =============================================================================
// Default Fallback Components
// =============================================================================

/**
 * Default skeleton loading fallback
 */
export function SuspenseSkeletonFallback({
  loadingText = 'Loading...',
  lines = 3,
  animation = 'wave',
  height = 40,
  sx = EMPTY_SX,
}: SuspenseFallbackProps) {
  return (
    <Box sx={{ p: 2, width: '100%', ...sx }} role="progressbar" aria-label={loadingText}>
      {Array.from({ length: lines }, (_, index) => (
        <Skeleton
          // biome-ignore lint/suspicious/noArrayIndexKey: generated list of lines as placeholders
          key={index}
          variant="text"
          animation={animation}
          height={height}
          sx={{
            mb: index === lines - 1 ? 0 : 1,
            width: index === lines - 1 ? '60%' : '100%', // Last line shorter
          }}
        />
      ))}
    </Box>
  )
}

// =============================================================================
// Error Boundary Components
// =============================================================================

/**
 * Default error fallback UI
 */
export function SuspenseErrorFallback({
  title = 'Component failed to load',
  subtitle = 'An error occurred while loading this content.',
  showDetails = false,
  retryText = 'Try Again',
  sx = EMPTY_SX,
  error,
  retry,
}: ErrorBoundaryProps & { error?: Error; retry?: () => void }) {
  return (
    <Box sx={{ p: 3, textAlign: 'center', ...sx }}>
      <AlertContent>{title}</AlertContent>
      <B2 color="textSecondary" sx={{ mb: 2 }}>
        {subtitle}
      </B2>

      {showDetails && error && (
        <Caption
          component="pre"
          sx={{
            backgroundColor: 'grey.50',
            borderRadius: BORDER_RADIUS,
            display: 'block',
            maxHeight: '200px',
            overflow: 'auto',
            p: 1,
            textAlign: 'left',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
          }}
        >
          {error.message}
          {error.stack && `\n\n${error.stack}`}
        </Caption>
      )}

      {retry && (
        <Button variant="contained" onClick={retry} sx={{ mt: 2 }}>
          {retryText}
        </Button>
      )}
    </Box>
  )
}

/**
 * Error boundary class component for catching errors in Suspense children
 */
class SuspenseErrorBoundary extends Component<
  {
    children: ReactNode
    fallback?: ReactElement | ((error: Error, retry: () => void) => ReactElement)
    errorBoundaryProps?: ErrorBoundaryProps
    onError?: (error: Error, errorInfo: ErrorInfo) => void
    name?: string
  },
  ErrorBoundaryState
> {
  private retryTimeoutId: number | null = null

  constructor(props: {
    children: ReactNode
    fallback?: ReactElement | ((error: Error, retry: () => void) => ReactElement)
    errorBoundaryProps?: ErrorBoundaryProps
    onError?: (error: Error, errorInfo: ErrorInfo) => void
    name?: string
  }) {
    super(props)
    this.state = { error: null, errorInfo: null, hasError: false }
  }

  public static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { error, hasError: true }
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const boundaryName = this.props.name || 'SuspenseErrorBoundary'
    log.error(`Error caught by ${boundaryName}:`, error, errorInfo)

    this.setState({ errorInfo })
    this.props.onError?.(error, errorInfo)
    this.props.errorBoundaryProps?.onError?.(error, errorInfo)
  }

  public componentWillUnmount() {
    if (this.retryTimeoutId) {
      clearTimeout(this.retryTimeoutId)
    }
  }

  public retry = () => {
    log.debug(`Retrying after error in ${this.props.name || 'SuspenseErrorBoundary'}`)
    this.setState({ error: null, errorInfo: null, hasError: false })
  }

  public render() {
    if (this.state.hasError && this.state.error) {
      const { fallback, errorBoundaryProps = {} } = this.props

      if (typeof fallback === 'function') {
        return fallback(this.state.error, this.retry)
      }

      if (fallback) {
        return fallback
      }

      return (
        <SuspenseErrorFallback
          {...errorBoundaryProps}
          error={this.state.error}
          retry={this.retry}
        />
      )
    }

    return this.props.children
  }
}

// =============================================================================
// Main Suspense Component
// =============================================================================

/**
 * React Suspense boundary with error boundary integration
 */
export function Suspense({
  children,
  fallback,
  fallbackProps = EMPTY_FALLBACK_PROPS,
  enableErrorBoundary = true,
  errorFallback,
  errorBoundaryProps = EMPTY_ERROR_PROPS,
  name,
}: SuspenseProps) {
  const defaultFallback = <SuspenseSkeletonFallback {...fallbackProps} />
  const finalFallback = fallback || defaultFallback

  const suspenseBoundary = <ReactSuspense fallback={finalFallback}>{children}</ReactSuspense>

  if (enableErrorBoundary) {
    return (
      <SuspenseErrorBoundary
        fallback={errorFallback}
        errorBoundaryProps={errorBoundaryProps}
        name={name}
      >
        {suspenseBoundary}
      </SuspenseErrorBoundary>
    )
  }

  return suspenseBoundary
}

// =============================================================================
// Standalone Error Boundary
// =============================================================================

/**
 * Standalone error boundary for use outside of Suspense
 */
export function ErrorBoundary({
  children,
  fallback,
  onError,
  name = 'ErrorBoundary',
  ...errorBoundaryProps
}: {
  children: ReactNode
  fallback?: ReactElement | ((error: Error, retry: () => void) => ReactElement)
  onError?: (error: Error, errorInfo: ErrorInfo) => void
  name?: string
} & ErrorBoundaryProps) {
  return (
    <SuspenseErrorBoundary
      fallback={fallback}
      errorBoundaryProps={errorBoundaryProps}
      onError={onError}
      name={name}
    >
      {children}
    </SuspenseErrorBoundary>
  )
}

/**
 * Comprehensive boundary that combines Suspense + Error Boundary with sensible defaults
 */
export function SuspenseBoundary({
  children,
  name = 'SuspenseBoundary',
  loadingLines = 3,
  ...props
}: Omit<SuspenseProps, 'fallbackProps'> & { name?: string; loadingLines?: number }) {
  return (
    <Suspense
      enableErrorBoundary={true}
      fallbackProps={{ lines: loadingLines }}
      name={name}
      {...props}
    >
      {children}
    </Suspense>
  )
}
