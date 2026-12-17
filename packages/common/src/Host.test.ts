import { describe, expect, it } from 'vitest'

import { Host } from './Host.ts'

interface Scenario {
  name: string
  host: Host

  createUrl: string
  createUrlApi: string
  createUrlNull: string
  domain: string | null
  domainWithPort: string | null
  isEnvNipIO: boolean
  isNipIO: boolean
  isIP: boolean
  isEnv: boolean
  port: number
  tld: string | null
  tldLength: number
  subdomain: string | null
}

describe('host', () => {
  // ---------------------------------------------
  //  Scenarios
  //
  // ip
  // 203.0.113.10:3000
  //
  // nip.io
  // app.dummy.com.127.0.0.1.nip.io:3000
  // api.dummy.com.127.0.0.1.nip.io:3000
  // app.pr123.stg.dummy.com.127.0.0.1.nip.io:3000
  // api.pr123.stg.dummy.com.127.0.0.1.nip.io:3000
  //
  // production
  // app.dummy.com
  // api.dummy.com
  //
  // stg (PR-based only)
  // app.pr123.stg.dummy.com
  // api.pr123.stg.dummy.com
  const scenarios: Scenario[] = []

  const isIP = false
  // nip.io production (no env)
  {
    const tldLength = 7
    const port = 3000

    scenarios.push({
      createUrl: 'http://app.dummy.com.127.0.0.1.nip.io:3000',
      createUrlApi: 'http://api.dummy.com.127.0.0.1.nip.io:3000/bar',
      createUrlNull: 'http://dummy.com.127.0.0.1.nip.io:3000',
      domain: 'dummy.com',
      domainWithPort: 'dummy.com:3000',

      host: new Host('http://app.dummy.com.127.0.0.1.nip.io:3000'),
      isEnv: false,
      isEnvNipIO: false,

      isIP,
      isNipIO: true,
      name: 'nip.io app subdomain (no PR)',
      port,
      subdomain: 'app',
      tld: 'dummy.com.127.0.0.1.nip.io',
      tldLength,
    })

    scenarios.push({
      createUrl: 'http://api.dummy.com.127.0.0.1.nip.io:3000',
      createUrlApi: 'http://api.dummy.com.127.0.0.1.nip.io:3000/bar',
      createUrlNull: 'http://dummy.com.127.0.0.1.nip.io:3000',
      domain: 'dummy.com',
      domainWithPort: 'dummy.com:3000',

      host: new Host('http://api.dummy.com.127.0.0.1.nip.io:3000'),
      isEnv: false,
      isEnvNipIO: false,

      isIP,
      isNipIO: true,
      name: 'nip.io api subdomain (no PR)',
      port,
      subdomain: 'api',
      tld: 'dummy.com.127.0.0.1.nip.io',
      tldLength,
    })

    scenarios.push({
      createUrl: 'http://dummy.com.127.0.0.1.nip.io:3000',
      createUrlApi: 'http://api.dummy.com.127.0.0.1.nip.io:3000/bar',
      createUrlNull: 'http://dummy.com.127.0.0.1.nip.io:3000',
      domain: 'dummy.com',
      domainWithPort: 'dummy.com:3000',

      host: new Host('http://dummy.com.127.0.0.1.nip.io:3000'),
      isEnv: false,
      isEnvNipIO: false,

      isIP,
      isNipIO: true,
      name: 'nip.io no subdomain',
      port,
      subdomain: null,
      tld: 'dummy.com.127.0.0.1.nip.io',
      tldLength,
    })
  }

  // production
  {
    const tldLength = 1
    const port = 443
    scenarios.push({
      createUrl: 'https://app.dummy.com',
      createUrlApi: 'https://api.dummy.com/bar',
      createUrlNull: 'https://dummy.com',
      domain: 'dummy.com',
      domainWithPort: 'dummy.com',

      host: new Host('https://app.dummy.com'),
      isEnv: false,
      isEnvNipIO: false,

      isIP,
      isNipIO: false,
      name: 'production app subdomain',
      port,
      subdomain: 'app',
      tld: 'dummy.com',
      tldLength,
    })

    scenarios.push({
      createUrl: 'https://api.dummy.com',
      createUrlApi: 'https://api.dummy.com/bar',
      createUrlNull: 'https://dummy.com',
      domain: 'dummy.com',
      domainWithPort: 'dummy.com',

      host: new Host('https://api.dummy.com'),
      isEnv: false,
      isEnvNipIO: false,

      isIP,
      isNipIO: false,
      name: 'production api subdomain',
      port,
      subdomain: 'api',
      tld: 'dummy.com',
      tldLength,
    })

    scenarios.push({
      createUrl: 'https://dummy.com',
      createUrlApi: 'https://api.dummy.com/bar',
      createUrlNull: 'https://dummy.com',
      domain: 'dummy.com',
      domainWithPort: 'dummy.com',

      host: new Host('https://dummy.com'),
      isEnv: false,
      isEnvNipIO: false,

      isIP,
      isNipIO: false,
      name: 'production no subdomain',
      port,
      subdomain: null,
      tld: 'dummy.com',
      tldLength,
    })

    scenarios.push({
      createUrl: 'https://dummy.com',
      createUrlApi: 'https://api.dummy.com/bar',
      createUrlNull: 'https://dummy.com',
      domain: 'dummy.com',
      domainWithPort: 'dummy.com',

      host: new Host('https://public.dummy.com'),
      isEnv: false,
      isEnvNipIO: false,

      isIP,
      isNipIO: false,
      name: 'production public',
      port,
      subdomain: 'public',
      tld: 'dummy.com',
      tldLength,
    })
  }

  // stg (PR-based only)
  {
    const tldLength = 3
    const port = 80
    scenarios.push({
      createUrl: 'http://app.pr123.stg.dummy.com',
      createUrlApi: 'http://api.pr123.stg.dummy.com/bar',
      createUrlNull: 'http://pr123.stg.dummy.com',
      domain: 'dummy.com',
      domainWithPort: 'dummy.com',

      host: new Host('http://app.pr123.stg.dummy.com'),
      isEnv: true,
      isEnvNipIO: false,

      isIP,
      isNipIO: false,
      name: 'stg pr123 app subdomain',
      port,
      subdomain: 'app',
      tld: 'pr123.stg.dummy.com',
      tldLength,
    })

    scenarios.push({
      createUrl: 'http://api.pr123.stg.dummy.com',
      createUrlApi: 'http://api.pr123.stg.dummy.com/bar',
      createUrlNull: 'http://pr123.stg.dummy.com',
      domain: 'dummy.com',
      domainWithPort: 'dummy.com',

      host: new Host('http://api.pr123.stg.dummy.com'),
      isEnv: true,
      isEnvNipIO: false,

      isIP,
      isNipIO: false,
      name: 'stg pr123 api subdomain',
      port,
      subdomain: 'api',
      tld: 'pr123.stg.dummy.com',
      tldLength,
    })
  }

  // nip.io PR-based staging
  {
    const tldLength = 9
    const port = 3000

    scenarios.push({
      createUrl: 'http://app.pr123.stg.dummy.com.127.0.0.1.nip.io:3000',
      createUrlApi: 'http://api.pr123.stg.dummy.com.127.0.0.1.nip.io:3000/bar',
      createUrlNull: 'http://pr123.stg.dummy.com.127.0.0.1.nip.io:3000',
      domain: 'dummy.com',
      domainWithPort: 'dummy.com:3000',

      host: new Host('http://app.pr123.stg.dummy.com.127.0.0.1.nip.io:3000'),
      isEnv: true,
      isEnvNipIO: true,

      isIP,
      isNipIO: true,
      name: 'nip.io pr123 app subdomain',
      port,
      subdomain: 'app',
      tld: 'pr123.stg.dummy.com.127.0.0.1.nip.io',
      tldLength,
    })

    scenarios.push({
      createUrl: 'http://api.pr123.stg.dummy.com.127.0.0.1.nip.io:3000',
      createUrlApi: 'http://api.pr123.stg.dummy.com.127.0.0.1.nip.io:3000/bar',
      createUrlNull: 'http://pr123.stg.dummy.com.127.0.0.1.nip.io:3000',
      domain: 'dummy.com',
      domainWithPort: 'dummy.com:3000',

      host: new Host('http://api.pr123.stg.dummy.com.127.0.0.1.nip.io:3000'),
      isEnv: true,
      isEnvNipIO: true,

      isIP,
      isNipIO: true,
      name: 'nip.io pr123 api subdomain',
      port,
      subdomain: 'api',
      tld: 'pr123.stg.dummy.com.127.0.0.1.nip.io',
      tldLength,
    })
  }

  /**
   * Ip
   */
  scenarios.push({
    createUrl: 'http://203.0.113.10:3000',
    createUrlApi: 'http://203.0.113.10:3000/bar',
    createUrlNull: 'http://203.0.113.10:3000',
    domain: null,
    domainWithPort: ':3000',

    host: new Host('http://203.0.113.10:3000'),
    isEnv: false,
    isEnvNipIO: false,
    isIP: true,
    isNipIO: false,
    name: 'ip only',
    port: 3000,
    subdomain: null,
    tld: null,
    tldLength: 0,
  })

  /**
   * IPv6 (bracketed)
   */
  scenarios.push({
    createUrl: 'http://[::1]:3000',
    createUrlApi: 'http://[::1]:3000/bar',
    createUrlNull: 'http://[::1]:3000',
    domain: null,
    domainWithPort: ':3000',

    host: new Host('http://[::1]:3000'),
    isEnv: false,
    isEnvNipIO: false,
    isIP: true,
    isNipIO: false,
    name: 'ipv6 loopback with port',
    port: 3000,
    subdomain: null,
    tld: null,
    tldLength: 0,
  })

  scenarios.push({
    createUrl: 'http://[fe80::1]',
    createUrlApi: 'http://[fe80::1]/bar',
    createUrlNull: 'http://[fe80::1]',
    domain: null,
    domainWithPort: null,

    host: new Host('http://[fe80::1]'),
    isEnv: false,
    isEnvNipIO: false,
    isIP: true,
    isNipIO: false,
    name: 'ipv6 link-local no port',
    port: 80,
    subdomain: null,
    tld: null,
    tldLength: 0,
  })

  /**
   * storybook
   */
  scenarios.push({
    createUrl: 'file://',
    createUrlApi: 'file:///bar',
    createUrlNull: 'file://',
    domain: null,
    domainWithPort: null,

    host: new Host(
      'file:///Users/kross/projects/js/.storybook-out/iframe.html?id=appbar-appbarpublic--default',
    ),
    isEnv: false,
    isEnvNipIO: false,
    isIP: false,
    isNipIO: false,
    name: 'storybook file-based',
    port: 80,
    subdomain: null,
    tld: null,
    tldLength: 0,
  })

  scenarios.forEach((scenario) => {
    describe(scenario.name, () => {
      const host = scenario.host
      it.concurrent('isEnvNipIO()', () => {
        expect(host.isEnvNipIO()).toBe(scenario.isEnvNipIO) // , `for host)${host}`
      })

      it.concurrent('isNipIO()', () => {
        expect(host.isNipIO()).toBe(scenario.isNipIO) // , `for host)${host}`
      })

      it.concurrent('isIP()', () => {
        expect(host.isIP()).toBe(scenario.isIP) // , `for host)${host}`
      })

      it.concurrent('isEnv()', () => {
        expect(host.isEnv()).toBe(scenario.isEnv) // , `for host)${host}`
      })

      it.concurrent('port', () => {
        const result = host.port()
        expect(result).toBe(scenario.port) // , `expected ${scenario.port} but found ${result} for host)${host}`
      })

      it.concurrent('domain', () => {
        const result = host.domain()
        expect(result).toBe(scenario.domain) // , `expected ${scenario.domain} but found ${result} for host)${host}`
      })

      it.concurrent('domainWithPort', () => {
        const result = host.domainWithPort()
        expect(result).toBe(scenario.domainWithPort) // , `expected ${scenario.domainWithPort} but found ${result} for host)${host}`
      })

      it.concurrent('tldLength', () => {
        const result = host.tldLength()
        expect(result).toBe(scenario.tldLength) // , `expected ${scenario.tldLength} but found ${result} for host)${host}`
      })

      it.concurrent('tld', () => {
        const result = host.tld()
        expect(result).toBe(scenario.tld) // , `expected ${scenario.tld} but found ${result} for host ${host}`)
      })

      it.concurrent('createUrl', () => {
        const result = host.createUrl()
        expect(result).toBe(scenario.createUrl) // , `expected ${scenario.createUrl} but found ${result} for host)${host}`
      })

      it.concurrent('createUrl (api subdomain, bar path)', () => {
        const result = host.createUrl({ path: '/bar', subdomain: 'api' })
        expect(result).toBe(scenario.createUrlApi) // , `expected ${scenario.createUrlApi} but found ${result} for host)${host}`
      })
      it.concurrent('createUrl (null subdomain)', () => {
        const result = host.createUrl({ subdomain: null })
        expect(result).toBe(scenario.createUrlNull) // , `expected ${scenario.createUrlApi} but found ${result} for host)${host}`
      })

      it.concurrent('subdomain', () => {
        const result = host.subdomain()
        expect(result).toBe(scenario.subdomain) // , `expected ${scenario.subdomain} but found ${result} for host)${host}`
      })
    })
  })
})

describe('Host.parse', () => {
  it('returns a Host for a valid href', () => {
    expect(Host.parse('https://app.dummy.com')).toBeInstanceOf(Host)
  })

  it.concurrent.each(['http://', 'https://', 'http:// ', 'http://:80'])(
    'returns null for blank/malformed %j',
    (href) => {
      expect(Host.parse(href)).toBeNull()
    },
  )

  it('constructor still throws on blank input (use Host.parse to avoid)', () => {
    expect(() => new Host('http://')).toThrow()
  })

  it('parse succeeds for a bracketed IPv6 host and createUrl now resolves it (subdomain ignored for IPs)', () => {
    // new URL() accepts [::1]:3000 and isIP() now recognizes bracketed IPv6, so the host takes the
    // IP branch: createUrl returns the host as-is and ignores any subdomain rewrite.
    const host = Host.parse('http://[::1]:3000')
    expect(host).toBeInstanceOf(Host)
    expect(host?.createUrl({ subdomain: 'api' })).toBe('http://[::1]:3000')
  })
})

describe('Host.parseUrl', () => {
  it('returns the derived url for a valid href', () => {
    expect(Host.parseUrl('https://app.dummy.com', { subdomain: 'api' })).toBe(
      'https://api.dummy.com',
    )
  })

  it('passes through path and subdomain options', () => {
    expect(Host.parseUrl('https://app.dummy.com', { path: '/graphql', subdomain: 'api' })).toBe(
      'https://api.dummy.com/graphql',
    )
  })

  it.concurrent.each([
    'http://', // blank host — new URL() throws
    'https://',
    'http:// ', // whitespace host — new URL() throws
  ])('returns null when construction or createUrl throws for %j', (href) => {
    expect(Host.parseUrl(href, { subdomain: 'api' })).toBeNull()
  })

  it.concurrent.each([
    ['http://[::1]:3000', 'http://[::1]:3000'], // IPv6 now parses; IP hosts ignore subdomain
    ['http://[fe80::1]', 'http://[fe80::1]'],
  ])('returns the IPv6 url (subdomain ignored) for %j', (href, expected) => {
    expect(Host.parseUrl(href, { subdomain: 'api' })).toBe(expected)
  })
})
