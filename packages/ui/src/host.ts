import { Host } from '@alienfast/common/Host'

// Lazy singleton — defers window access so the module is safe to import during SSR.
let _host: Host | undefined
export function getHost(): Host {
  if (!_host) {
    _host = new Host(window.location.href)
  }
  return _host
}
