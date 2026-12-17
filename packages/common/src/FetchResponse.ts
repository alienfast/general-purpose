import { Logger } from '@alienfast/logger'
import type { Response } from '@buttercup/fetch'

const log = Logger.get('FetchResponse')

export class FetchResponse {
  public requestBodyOrFormData?: FormData | BodyInit
  public data: any
  public mask: boolean
  public method: string
  public requestUrl: string
  public response: Response
  public url: string
  public status: number
  public statusText: string

  constructor(
    method: string,
    requestUrl: string,
    response: Response,
    requestBodyOrFormData?: FormData | BodyInit,
    mask = false,
  ) {
    this.method = method
    this.requestUrl = requestUrl
    this.response = response
    this.requestBodyOrFormData = requestBodyOrFormData
    this.mask = mask

    this.url = this.response.url
    this.status = this.response.status
    this.statusText = this.response.statusText

    this._log()
  }

  public get ok(): boolean {
    return !this.hasError()
  }

  /**
   * must use `await response.json()`
   */
  public async json() {
    if (!this.data) {
      this.data = await this.response.json()
    }

    return this.data
  }

  public assertStatus(): void {
    if (this.hasError()) {
      throw new Error(`${this.method} ${this.requestUrl} ${this.status} ${this.statusText}`)
    }
  }

  public hasError(): boolean {
    if (this.status >= 200 && this.status < 300) {
      return false
    } else {
      return true
    }
  }

  public _log() {
    if (this.hasError()) {
      const whitelistedUrls = [/\/sign_in/]
      if (!whitelistedUrls.some((rx) => rx.test(this.requestUrl))) {
        log.error(...this.logArgs())
      }
    } else if (log.isDebugEnabled()) {
      log.debug(...this.logArgs())
    }
  }

  public logArgs() {
    const args = [this.method, this.requestUrl, this.status, this.response]
    if (this.requestBodyOrFormData) {
      args.push(String(this._maskSensitiveValues()))
    }

    return args
  }

  private _maskSensitiveValues() {
    if (!this.mask) {
      return this.requestBodyOrFormData
    } else {
      const { password, ...rest } = (this.requestBodyOrFormData || {}) as any
      return String(rest)
    }
  }
}
