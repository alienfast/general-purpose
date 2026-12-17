import { fetch } from '@buttercup/fetch'

import { FetchResponse } from './FetchResponse.ts'

const CREDENTIALS = 'same-origin'
const JSON_HEADERS: { [name: string]: string } = {
  Accept: 'application/json',
  'Content-Type': 'application/json',
}

export const FILE_META: RequestInit = {
  credentials: CREDENTIALS,
  headers: { Accept: 'application/json' },
}

export const JSON_META: RequestInit = { credentials: CREDENTIALS, headers: JSON_HEADERS }

// cross-origin head request i.e. check to see if it exists
export async function head(url: string): Promise<FetchResponse> {
  const response = await fetch(url, {
    headers: { Accept: '*/*' },
    method: 'HEAD',
    mode: 'cors', // no idea why this type suddenly fails, because it works in the browser runtime
  } as any) // RequestInit
  return new FetchResponse('head', url, response)
}

export async function get(url: string): Promise<FetchResponse> {
  const response = await fetch(
    url,

    Object.assign({}, JSON_META, { method: 'GET' }) as any, // RequestInit
  )
  return new FetchResponse('get', url, response)
}

export async function post(
  url: string,
  bodyOrFormData: FormData | BodyInit,
  headers?: RequestInit,
  mask?: boolean,
): Promise<FetchResponse> {
  let defaultHeaders = FILE_META
  let body: BodyInit
  if (bodyOrFormData instanceof FormData) {
    body = bodyOrFormData
  } else {
    defaultHeaders = JSON_META
    body = bodyOrFormData ? JSON.stringify(bodyOrFormData) : ''
  }

  const defaultInit: RequestInit = { body, method: 'POST' }

  const headersToUse = headers ?? defaultHeaders

  const response = await fetch(
    url,
    Object.assign({} as RequestInit, headersToUse, defaultInit) as any,
  ) // RequestInit
  return new FetchResponse('post', url, response, bodyOrFormData, mask)
}
