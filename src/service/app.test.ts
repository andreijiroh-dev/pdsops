import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { PDS } from '@atproto/pds'
import { createServiceApp } from './app.ts'
import { ver } from './index.ts'

function createMockPds(opts?: {
  hostname?: string
  serviceHandleDomains?: string[]
  accounts?: Record<string, object>
  throwOnLookup?: boolean
}): PDS {
  const hostname = opts?.hostname ?? 'pds.example.com'
  const serviceHandleDomains = opts?.serviceHandleDomains ?? ['.pds.example.com']
  const accounts = opts?.accounts ?? {}

  return {
    ctx: {
      cfg: {
        service: { hostname },
        identity: { serviceHandleDomains },
      },
      accountManager: {
        getAccount: async (handle: string) => {
          if (opts?.throwOnLookup) {
            throw new Error('database unavailable')
          }
          return accounts[handle] ?? null
        },
      },
    },
  } as unknown as PDS
}

describe('GET /tls-check', () => {
  it('returns 400 when domain query param is missing', async () => {
    const app = createServiceApp(createMockPds())
    const res = await app.request('/tls-check')
    assert.equal(res.status, 400)
    assert.deepEqual(await res.json(), {
      error: 'InvalidRequest',
      message: 'bad or missing domain query param',
    })
  })

  it('returns 200 for the PDS service hostname itself', async () => {
    const app = createServiceApp(createMockPds({ hostname: 'pds.example.com' }))
    const res = await app.request('/tls-check?domain=pds.example.com')
    assert.equal(res.status, 200)
    assert.deepEqual(await res.json(), { success: true })
  })

  it('returns 400 when domain is not under a hosted handle domain', async () => {
    const app = createServiceApp(createMockPds())
    const res = await app.request('/tls-check?domain=alice.other.org')
    assert.equal(res.status, 400)
    assert.deepEqual(await res.json(), {
      error: 'InvalidRequest',
      message: 'handles are not provided on this domain',
    })
  })

  it('returns 404 when handle does not exist', async () => {
    const app = createServiceApp(createMockPds())
    const res = await app.request('/tls-check?domain=missing.pds.example.com')
    assert.equal(res.status, 404)
    assert.deepEqual(await res.json(), {
      error: 'NotFound',
      message: 'handle not found for this domain',
    })
  })

  it('returns 200 when hosted handle account exists', async () => {
    const app = createServiceApp(
      createMockPds({
        accounts: { 'alice.pds.example.com': { did: 'did:plc:alice' } },
      }),
    )
    const res = await app.request('/tls-check?domain=alice.pds.example.com')
    assert.equal(res.status, 200)
    assert.deepEqual(await res.json(), { success: true })
  })

  it('returns 500 on unexpected account lookup error', async () => {
    const app = createServiceApp(createMockPds({ throwOnLookup: true }))
    const res = await app.request('/tls-check?domain=alice.pds.example.com')
    assert.equal(res.status, 500)
    assert.deepEqual(await res.json(), {
      error: 'InternalServerError',
      message: 'Internal Server Error',
    })
  })
})

describe('ver()', () => {
  it('formats 0.x.y versions like the reference PDS distro', () => {
    assert.equal(ver('0.4', '0.5.1'), '0.4.5001')
    assert.equal(ver('0.4', '0.7.1'), '0.4.7001')
    assert.equal(ver('0.4', '1.0.0'), '1.0.0')
  })
})
