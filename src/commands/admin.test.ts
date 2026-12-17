import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createProgram } from '../cli.ts'
import { basicAuthHeader, parseEnvFile } from '../lib/pds-client.ts'

type RecordedRequest = {
  url: string
  method: string
  headers: Record<string, string>
  body?: unknown
}

function createMockFetch(
  handler: (req: RecordedRequest) => { status?: number; body?: unknown },
) {
  const requests: RecordedRequest[] = []

  const mockFetch: typeof fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input.toString()
    const method = init?.method ?? 'GET'
    const headers = (init?.headers ?? {}) as Record<string, string>
    const body =
      typeof init?.body === 'string' ? JSON.parse(init.body) : undefined

    const recorded: RecordedRequest = { url, method, headers, body }
    requests.push(recorded)

    const res = handler(recorded)
    return new Response(
      res.body !== undefined ? JSON.stringify(res.body) : '',
      {
        status: res.status ?? 200,
        headers: { 'Content-Type': 'application/json' },
      },
    )
  }

  return { mockFetch, requests }
}

const baseEnv = {
  PDS_HOSTNAME: 'pds.example.com',
  PDS_ADMIN_PASSWORD: 'secret-password',
  PDS_CRAWLERS: 'bsky.network,https://relay.example.org',
}

describe('parseEnvFile', () => {
  it('parses KEY=VALUE lines, comments, export prefix, and quotes', () => {
    const parsed = parseEnvFile(
      [
        '# comment',
        'PDS_HOSTNAME=pds.example.com',
        'export PDS_ADMIN_PASSWORD="my-secret"',
        "PDS_CRAWLERS='bsky.network'",
      ].join('\n'),
    )
    assert.deepEqual(parsed, {
      PDS_HOSTNAME: 'pds.example.com',
      PDS_ADMIN_PASSWORD: 'my-secret',
      PDS_CRAWLERS: 'bsky.network',
    })
  })
})

describe('create-invite-code', () => {
  it('creates an invite code and prints it to stdout', async () => {
    const output: string[] = []
    const { mockFetch, requests } = createMockFetch(() => ({
      body: { code: 'pds-example-12345' },
    }))

    const program = createProgram({
      createInviteCode: {
        env: baseEnv,
        fetch: mockFetch,
        stdout: (line) => output.push(line),
      },
    })

    await program.parseAsync(['create-invite-code'], { from: 'user' })

    assert.deepEqual(output, ['pds-example-12345'])
    assert.equal(requests.length, 1)
    assert.equal(
      requests[0]!.url,
      'https://pds.example.com/xrpc/com.atproto.server.createInviteCode',
    )
    assert.equal(
      requests[0]!.headers.Authorization,
      basicAuthHeader('admin', 'secret-password'),
    )
    assert.deepEqual(requests[0]!.body, { useCount: 1 })
  })
})

describe('request-crawl', () => {
  it('uses PDS_CRAWLERS when no hosts argument is passed', async () => {
    const output: string[] = []
    const { mockFetch, requests } = createMockFetch(() => ({ status: 200 }))

    const program = createProgram({
      requestCrawl: {
        env: baseEnv,
        fetch: mockFetch,
        stdout: (line) => output.push(line),
      },
    })

    await program.parseAsync(['request-crawl'], { from: 'user' })

    assert.equal(requests.length, 2)
    assert.equal(
      requests[0]!.url,
      'https://bsky.network/xrpc/com.atproto.sync.requestCrawl',
    )
    assert.equal(
      requests[1]!.url,
      'https://relay.example.org/xrpc/com.atproto.sync.requestCrawl',
    )
    assert.deepEqual(requests[0]!.body, { hostname: 'pds.example.com' })
    assert.deepEqual(output, [
      'Requesting crawl from bsky.network',
      'Requesting crawl from https://relay.example.org',
      'done',
    ])
  })
})

describe('account subcommands', () => {
  it('lists accounts in a formatted table', async () => {
    const output: string[] = []
    const { mockFetch } = createMockFetch((req) => {
      if (req.url.includes('com.atproto.sync.listRepos')) {
        return { body: { repos: [{ did: 'did:plc:alice123' }] } }
      }
      if (req.url.includes('com.atproto.admin.getAccountInfo')) {
        return {
          body: {
            did: 'did:plc:alice123',
            handle: 'alice.pds.example.com',
            email: 'alice@example.com',
          },
        }
      }
      return { status: 404 }
    })

    const program = createProgram({
      account: {
        env: baseEnv,
        fetch: mockFetch,
        stdout: (line) => output.push(line),
      },
    })

    await program.parseAsync(['account', 'list'], { from: 'user' })
    assert.match(output[0]!, /Handle\s+Email\s+DID/)
    assert.match(
      output[0]!,
      /alice\.pds\.example\.com\s+alice@example\.com\s+did:plc:alice123/,
    )
  })

  it('creates an account with generated password and invite code', async () => {
    const output: string[] = []
    const { mockFetch, requests } = createMockFetch((req) => {
      if (req.url.includes('createInviteCode')) {
        return { body: { code: 'invite-xyz' } }
      }
      if (req.url.includes('createAccount')) {
        return { body: { did: 'did:plc:newuser' } }
      }
      return { status: 404 }
    })

    const program = createProgram({
      account: {
        env: baseEnv,
        fetch: mockFetch,
        stdout: (line) => output.push(line),
        generatePassword: () => 'generated-pass-1234',
      },
    })

    await program.parseAsync(
      ['account', 'create', 'bob@example.com', 'bob.pds.example.com'],
      { from: 'user' },
    )

    assert.equal(requests.length, 2)
    assert.deepEqual(requests[1]!.body, {
      email: 'bob@example.com',
      handle: 'bob.pds.example.com',
      password: 'generated-pass-1234',
      inviteCode: 'invite-xyz',
    })
    assert.ok(output.some((l) => l.includes('did:plc:newuser')))
    assert.ok(output.some((l) => l.includes('generated-pass-1234')))
  })

  it('deletes an account when --yes is passed', async () => {
    const output: string[] = []
    const { mockFetch, requests } = createMockFetch(() => ({ status: 200 }))

    const program = createProgram({
      account: {
        env: baseEnv,
        fetch: mockFetch,
        stdout: (line) => output.push(line),
      },
    })

    await program.parseAsync(
      ['account', 'delete', 'did:plc:alice123', '--yes'],
      { from: 'user' },
    )

    assert.equal(requests.length, 1)
    assert.deepEqual(requests[0]!.body, { did: 'did:plc:alice123' })
    assert.deepEqual(output, ['did:plc:alice123 deleted'])
  })

  it('takes down and untakes down an account', async () => {
    const output: string[] = []
    const { mockFetch, requests } = createMockFetch(() => ({ status: 200 }))

    const program = createProgram({
      account: {
        env: baseEnv,
        fetch: mockFetch,
        stdout: (line) => output.push(line),
      },
    })

    await program.parseAsync(['account', 'takedown', 'did:plc:alice123'], {
      from: 'user',
    })
    await program.parseAsync(['account', 'untakedown', 'did:plc:alice123'], {
      from: 'user',
    })

    assert.equal(requests.length, 2)
    assert.equal(
      (requests[0]!.body as { takedown: { applied: boolean } }).takedown
        .applied,
      true,
    )
    assert.equal(
      (requests[1]!.body as { takedown: { applied: boolean } }).takedown
        .applied,
      false,
    )
    assert.deepEqual(output, [
      'did:plc:alice123 taken down',
      'did:plc:alice123 untaken down',
    ])
  })

  it('resets an account password', async () => {
    const output: string[] = []
    const { mockFetch, requests } = createMockFetch(() => ({ status: 200 }))

    const program = createProgram({
      account: {
        env: baseEnv,
        fetch: mockFetch,
        stdout: (line) => output.push(line),
        generatePassword: () => 'new-reset-pass-123',
      },
    })

    await program.parseAsync(
      ['account', 'reset-password', 'did:plc:alice123'],
      { from: 'user' },
    )

    assert.equal(requests.length, 1)
    assert.deepEqual(requests[0]!.body, {
      did: 'did:plc:alice123',
      password: 'new-reset-pass-123',
    })
    assert.ok(output.some((l) => l.includes('new-reset-pass-123')))
  })
})
