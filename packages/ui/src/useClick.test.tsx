// @vitest-environment jsdom

/**
 * The pathname that active links match against comes from the host's TenantNavigation provider, so the library needs no router of its own.
 */

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { Link } from './Link.tsx'
import { MockRouterState } from './test/MockRouterState.tsx'

afterEach(() => cleanup())

const projects = (
  <Link activeClassName="active" to="/projects">
    Projects
  </Link>
)

const link = () => screen.getByText('Projects')

describe('useClick active matching', () => {
  it('is active when the provider pathname matches `to`', () => {
    render(<MockRouterState pathname="/projects/7">{projects}</MockRouterState>)
    expect(link().classList.contains('active')).toBe(true)
  })

  it('follows a pathname change', () => {
    const { rerender } = render(<MockRouterState pathname="/projects">{projects}</MockRouterState>)
    rerender(<MockRouterState pathname="/people">{projects}</MockRouterState>)
    expect(link().classList.contains('active')).toBe(false)
  })

  it('renders inactive, with its href, when no provider is present', () => {
    render(projects)
    expect(link().classList.contains('active')).toBe(false)
    expect(link().getAttribute('href')).toBe('/projects')
  })
})
