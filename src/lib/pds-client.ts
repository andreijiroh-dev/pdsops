import { existsSync, readFileSync } from 'node:fs'

export type FetchLike = typeof fetch

export type PdsAdminConfig = {
  baseUrl: string
  hostname: string
  adminPassword: string
  crawlers?: string
}

export function parseEnvFile(content: string): Record<string, string> {
  const result: Record<string, string> = {}
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue

    const stripped = line.startsWith('export ') ? line.slice(7).trim() : line
    const eqIndex = stripped.indexOf('=')
    if (eqIndex === -1) continue

    const key = stripped.slice(0, eqIndex).trim()
    let value = stripped.slice(eqIndex + 1).trim()

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }

    if (key) {
      result[key] = value
    }
  }
  return result
}

export function loadEnvVars(
  envFilePath = process.env.PDS_ENV_FILE ?? '/pds/pds.env',
  env: Record<string, string | undefined> = process.env,
): Record<string, string | undefined> {
  if (!envFilePath || !existsSync(envFilePath)) {
    return env
  }
  const fileVars = parseEnvFile(readFileSync(envFilePath, 'utf8'))
  return { ...fileVars, ...env }
}

export function resolveBaseUrl(hostname: string): string {
  if (hostname.startsWith('http://') || hostname.startsWith('https://')) {
    return hostname.replace(/\/+$/, '')
  }
  const isLocal =
    hostname === 'localhost' ||
    hostname.startsWith('localhost:') ||
    hostname === '127.0.0.1' ||
    hostname.startsWith('127.0.0.1:')
  return `${isLocal ? 'http' : 'https'}://${hostname}`
}

export function resolveAdminConfig(opts?: {
  envFile?: string
  url?: string
  env?: Record<string, string | undefined>
}): PdsAdminConfig {
  const vars = loadEnvVars(opts?.envFile, opts?.env)
  const hostname = vars.PDS_HOSTNAME
  const adminPassword = vars.PDS_ADMIN_PASSWORD

  if (!hostname) {
    throw new Error(
      'Missing PDS_HOSTNAME (set it in the environment or in PDS_ENV_FILE)',
    )
  }
  if (!adminPassword) {
    throw new Error(
      'Missing PDS_ADMIN_PASSWORD (set it in the environment or in PDS_ENV_FILE)',
    )
  }

  return {
    baseUrl: opts?.url ? opts.url.replace(/\/+$/, '') : resolveBaseUrl(hostname),
    hostname,
    adminPassword,
    crawlers: vars.PDS_CRAWLERS,
  }
}

export function basicAuthHeader(username: string, password: string): string {
  const encoded = Buffer.from(`${username}:${password}`, 'utf8').toString(
    'base64',
  )
  return `Basic ${encoded}`
}

export class XrpcClientError extends Error {
  status: number
  error?: string

  constructor(status: number, message: string, error?: string) {
    super(message)
    this.name = 'XrpcClientError'
    this.status = status
    this.error = error
  }
}

export class PdsAdminClient {
  readonly baseUrl: string
  readonly hostname: string
  readonly adminPassword: string
  private readonly fetchImpl: FetchLike

  constructor(config: PdsAdminConfig, fetchImpl: FetchLike = fetch) {
    this.baseUrl = config.baseUrl
    this.hostname = config.hostname
    this.adminPassword = config.adminPassword
    this.fetchImpl = fetchImpl
  }

  async get<T>(
    nsid: string,
    params?: Record<string, string | number | undefined>,
    opts?: { auth?: boolean; baseUrl?: string },
  ): Promise<T> {
    const url = new URL(`/xrpc/${nsid}`, opts?.baseUrl ?? this.baseUrl)
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined) {
          url.searchParams.set(k, String(v))
        }
      }
    }

    const headers: Record<string, string> = {}
    if (opts?.auth) {
      headers.Authorization = basicAuthHeader('admin', this.adminPassword)
    }

    const res = await this.fetchImpl(url, { method: 'GET', headers })
    return this.parseResponse<T>(res)
  }

  async post<T>(
    nsid: string,
    body?: unknown,
    opts?: { auth?: boolean; baseUrl?: string },
  ): Promise<T> {
    const url = new URL(`/xrpc/${nsid}`, opts?.baseUrl ?? this.baseUrl)
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }
    if (opts?.auth) {
      headers.Authorization = basicAuthHeader('admin', this.adminPassword)
    }

    const res = await this.fetchImpl(url, {
      method: 'POST',
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
    return this.parseResponse<T>(res)
  }

  private async parseResponse<T>(res: Response): Promise<T> {
    const text = await res.text()
    let data: unknown
    if (text) {
      try {
        data = JSON.parse(text)
      } catch {
        data = text
      }
    }

    if (!res.ok) {
      const errObj =
        typeof data === 'object' && data !== null
          ? (data as { message?: string; error?: string })
          : undefined
      const message =
        errObj?.message ||
        (typeof data === 'string' && data) ||
        `HTTP ${res.status} ${res.statusText}`
      throw new XrpcClientError(res.status, message, errObj?.error)
    }

    return data as T
  }
}
