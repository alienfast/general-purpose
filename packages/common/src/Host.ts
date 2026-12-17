import { isBlank } from './util/isBlank.ts'

const IPV4_REGEX = /^(\d+\.\d+.\d+.\d+)(?::\d+)?$/
const ENV_REGEX = /(^|\.)(dev|qa|stg|prod)\.\w+\.\w+.*$/
const ENV_XIP_IO_REGEX = /(dev|qa|stg|prod)\.\w+\.\w+\.(\d+\.){3}\d+\.nip\.io(?::\d+)?$/
const PR_REGEX = /\.pr\d+\./
const NIP_IO_REGEX = /nip.io/

export class Host {
  public href: string // original
  public url: URL
  private xtldLength: number | undefined
  private xisEnvNipIO: boolean | undefined
  private xisNipIO: boolean | undefined
  private xisIP: boolean | undefined
  private xisEnv: boolean | undefined
  private xisFile: boolean | undefined
  private xisPublic: boolean | undefined
  private xhasSubdomains: boolean | undefined
  private xdomainWithPort: string | undefined | null
  private xdomain: string | undefined | null
  private xsubdomain: string | undefined | null
  private xport: number | undefined
  private xisHttps: boolean | undefined
  private xtldWithPort: string | undefined | null
  private xtld: string | undefined | null
  private xprotocol: string | undefined
  private xsubdomains: string | undefined | null

  constructor(href: string) {
    this.href = href
    this.url = new URL(href)
  }

  /**
   * Non-throwing variant of `new Host(href)`. Returns null on a blank/malformed href that makes
   * `new URL()` throw, instead of the TypeError. NOTE: this only guards *construction* — methods
   * on the returned Host (createUrl, tld, etc.) can still throw for an href that `new URL()`
   * accepts but Host's domain parsing rejects. (Bracketed IPv6 hosts like `[::1]:3000` are now
   * parsed correctly and no longer throw — see `isIP`.) To derive a URL from an untrusted Host
   * header use `Host.parseUrl`, which guards the whole operation.
   */
  static parse(href: string): Host | null {
    try {
      return new Host(href)
    } catch {
      return null
    }
  }

  /**
   * Non-throwing safe URL derivation: builds a Host from `href` and returns `createUrl(options)`,
   * or null if EITHER step throws. Unlike `Host.parse`, this guards the full operation — both
   * `new URL()` (blank/malformed host) and `createUrl()`. Use this, with a fallback, to derive
   * an origin or endpoint from an untrusted request Host header.
   */
  static parseUrl(
    href: string,
    options?: { path?: string; subdomain?: string | null; allowPublic?: boolean },
  ): string | null {
    try {
      return new Host(href).createUrl(options)
    } catch {
      return null
    }
  }

  public eql(other: Host): boolean {
    if (!other) {
      return false
    }
    return (
      this.subdomain() === other.subdomain() && this.domainWithPort() === other.domainWithPort()
    )
  }

  public toString() {
    return this.url.host
  }

  public tldLength(): number {
    if (this.xtldLength !== undefined) {
      return this.xtldLength
    }

    this.xtldLength = (() => {
      if (this.isNipIO()) {
        // get into nip io logic with one conditional for efficiency
        if (this.isEnvNipIO()) {
          // Check if PR-based pattern (app.pr123.stg.dummy.com.127.0.0.1.nip.io)
          if (PR_REGEX.test(this.url.host)) {
            return 9 // app.pr123.stg.dummy.com.127.0.0.1.nip.io
          }
          return 8 // app.stg.dummy.com.127.0.0.1.nip.io
        } else {
          return 7 // app.dummy.com.127.0.0.1.nip.io
        }
        // else if isIP
        //   if isEnv
        //     7 // stg.acme.dummy.com.10.1.10.33
        //   else
        //     6 // acme.dummy.com.10.1.10.33
        //   }
      } else if (this.isEnv()) {
        // Check if PR-based pattern (app.pr123.stg.dummy.com)
        if (PR_REGEX.test(this.url.host)) {
          return 3 // app.pr123.stg.dummy.com
        }
        return 2 // app.stg.dummy.com
      } else if (this.isIP() || this.isFile()) {
        return 0
      } else {
        return 1 // app.dummy.com
      }
    })()
    return this.xtldLength
  }

  public isEnvNipIO() {
    if (this.xisEnvNipIO !== undefined) {
      return this.xisEnvNipIO
    }
    this.xisEnvNipIO = ENV_XIP_IO_REGEX.test(this.url.host)
    return this.xisEnvNipIO
  }

  public isNipIO() {
    if (this.xisNipIO !== undefined) {
      return this.xisNipIO
    }
    this.xisNipIO = NIP_IO_REGEX.test(this.url.host)
    return this.xisNipIO
  }

  public isIP() {
    if (this.xisIP !== undefined) {
      return this.xisIP
    }
    // IPv4 via the dotted-quad regex; IPv6 via the WHATWG-URL bracketed hostname
    // (new URL('http://[::1]:3000').hostname === '[::1]'). A registrable domain never
    // contains brackets, so the bracket test is a reliable IPv6 signal.
    this.xisIP = IPV4_REGEX.test(this.url.host) || this.url.hostname.startsWith('[')
    return this.xisIP
  }

  public isFile() {
    if (this.xisFile !== undefined) {
      return this.xisFile
    }
    this.xisFile = this.href.startsWith('file')
    return this.xisFile
  }

  public isEnv() {
    if (this.xisEnv !== undefined) {
      return this.xisEnv
    }
    this.xisEnv = ENV_REGEX.test(this.url.host)
    return this.xisEnv
  }

  public isPublic() {
    if (this.xisPublic !== undefined) {
      return this.xisPublic
    }
    this.xisPublic = this.url.host.startsWith('public.')
    return this.xisPublic
  }

  public hasSubdomains(): boolean {
    if (this.xhasSubdomains !== undefined) {
      return this.xhasSubdomains
    }
    this.xhasSubdomains = !this.isIP() && !isBlank(this.subdomains())
    return this.xhasSubdomains
  }

  // conditional rewrite with subdomain
  public rewriteWith(subdomain: string): string {
    if (this.isFile()) {
      throw new Error(`Unable to rewrite with subdomain for file: ${this.href}`)
    }
    if (this.isIP()) {
      throw new Error(`Unable to rewrite with subdomain for ip: ${this.url.host}`)
    }

    return `${subdomain}.${this.stripSubdomains()}`
  }

  public stripSubdomains(): string {
    if (this.isFile()) {
      return this.href
    }
    if (this.isIP()) {
      return this.url.host
    }

    if (!this.hasSubdomains()) {
      return this.url.host
    } else {
      const subdomains = this.subdomains()
      let newHost = this.url.host
      newHost = newHost.replace(new RegExp(`^${subdomains}`), '')
      return newHost
    }
  }

  // domain with port only, no env
  public domainWithPort(): string | null {
    if (this.xdomainWithPort !== undefined) {
      return this.xdomainWithPort as string
    }
    this.xdomainWithPort = (() => {
      let host: string

      if (this.isNipIO()) {
        // e.g. 'acme.dummy.com.127.0.0.1.nip.io' or 'dummy.com.127.0.0.1.nip.io'
        host = this.url.host.replace(/.(\w+.){4}nip.io/, '')
        // result is acme.dummy.com
        // else if isIP
        //   // acme.dummy.com.10.1.10.33:3000
        //   host = this.url.host.gsub(/\.(\d+\.\d+.\d+.\d+)/, '')
        //   // result is acme.dummy.com:3000
      } else {
        host = this.url.host
      }

      // 203.0.113.10:3000
      // dummy.com
      // acme.dummy.com
      // dummy.com:3000
      // acme.dummy.com:3000
      const result = host.match(/((\w+.){1}[a-z]+(:\d+)?)$/)
      if (!result) {
        // raise "Unable to parse domain with port from ${host} (obtained from http_host: ${this.url.host})"
        const parsedPort = this.parsePort(host)
        return parsedPort === null ? null : `:${parsedPort}`
      } else {
        return result[0]
      }
    })()
    return this.xdomainWithPort as string
  }

  // domain only, no env
  public domain(): string | null {
    if (this.xdomain !== undefined) {
      return this.xdomain
    }

    this.xdomain = (() => {
      const withoutPort = this.stripPort(this.domainWithPort())
      if (isBlank(withoutPort)) {
        return null
      }
      return withoutPort
    })()
    return this.xdomain as string | null
  }

  // return the first subdomain
  public subdomain(): string | null {
    if (this.xsubdomain !== undefined) {
      return this.xsubdomain
    }
    this.xsubdomain = (() => {
      if (this.isIP() || this.isFile()) {
        return null
      }
      const subdomains = this.subdomains()
      if (!subdomains) {
        return null
      }
      const s = /^(\w+)/.exec(subdomains)
      if (!s) {
        return null
      }
      return s[0]
    })()
    return this.xsubdomain as string | null
  }

  public port() {
    if (this.xport !== undefined) {
      return this.xport
    }
    this.xport = (() => {
      const parsed = this.parsePort(this.domainWithPort())
      if (parsed) {
        return parsed
      } else {
        return this.standardPort()
      }
    })()
    return this.xport
  }

  public isHttps() {
    if (this.xisHttps !== undefined) {
      return this.xisHttps
    }
    this.xisHttps = this.url.protocol === 'https:'
    return this.xisHttps
  }

  //  tldWithPort is different in that it will return the environment etc
  public tldWithPort(): string | null {
    if (this.xtldWithPort !== undefined) {
      return this.xtldWithPort
    }
    this.xtldWithPort = (() => {
      if (this.isIP() || this.isFile()) {
        return this.domainWithPort() // just return the port
      } else {
        const re = `((\\w+.){${this.tldLength()}}[a-z]+(\\:\\d+)?)$`
        // w ((\w+.){7}[a-z]+(\:\d+)?)$
        // n ((w+.){7}[a-z]+(:d+)?)$
        const matches = new RegExp(re).exec(this.url.host)
        if (!matches) {
          throw new Error('Expected matches but found none.')
        }
        return matches[0]
      }
    })()
    return this.xtldWithPort as string
  }

  // @returns `dummy.com` from any root or subdomain
  public tld() {
    if (this.xtld !== undefined) {
      return this.xtld
    }
    const tldWithPort = this.tldWithPort()
    this.xtld = this.stripPort(tldWithPort)
    this.xtld = isBlank(this.xtld) ? null : this.xtld
    return this.xtld
  }

  // An externally accessible url, so by default, 'public' is stripped
  public createUrl(
    options: { path?: string; subdomain?: string | null; allowPublic?: boolean } = {},
  ): string {
    if (this.isFile()) {
      return `${this.protocol()}${options.path || ''}`
    } else if (this.isIP()) {
      return `${this.protocol()}${this.url.host}${options.path || ''}`
    } else {
      const port = (() => {
        const p = this.port()
        if (p === 443 || p === 80) {
          return ''
        } else {
          return `:${p}`
        }
      })()
      // default to our subdomain, but allow it to be overridden
      const resolvedOptions = { ...{ path: '', subdomain: this.subdomain() }, ...options }
      const subdomain = resolvedOptions.subdomain
      const sub = (() => {
        if (!subdomain || ('public' === subdomain && !resolvedOptions.allowPublic)) {
          return ''
        } else {
          return `${subdomain}.`
        }
      })()

      return `${this.protocol()}${sub}${this.tld()}${port}${resolvedOptions.path}`
    }
  }

  private parsePort(text: string | null): number | null {
    // could be null host for storybook/chromatic build as it is serving via file protocol
    if (text) {
      const result = /:(\d+)$/.exec(text)
      if (result) {
        return parseInt(result[1], 10)
      }
    }
    return null
  }

  private stripPort(s: string | null): string | null {
    if (!s) {
      return s
    }
    return s.replace(/(:\d+)/, '')
  }

  // Returns the standard \port number for this request's protocol.
  private standardPort() {
    return this.isHttps() ? 443 : 80
  }

  // Returns 'https://' if this is an SSL request and 'http://' otherwise.
  private protocol() {
    if (this.xprotocol !== undefined) {
      return this.xprotocol
    }
    if (this.isFile()) {
      this.xprotocol = 'file://'
    } else {
      this.xprotocol = this.isHttps() ? 'https://' : 'http://'
    }
    return this.xprotocol
  }

  private subdomains(): string | null {
    if (this.xsubdomains !== undefined) {
      return this.xsubdomains
    }
    const re = new RegExp(`(.*)${this.tldWithPort()}$`)
    const matches = re.exec(this.url.host)
    if (!matches) {
      this.xsubdomains = null
    } else {
      this.xsubdomains = matches[1]
    }
    return this.xsubdomains
  }
}
