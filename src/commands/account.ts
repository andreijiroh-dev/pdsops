import { randomBytes } from 'node:crypto'
import { stdin as defaultInput, stdout as defaultOutput } from 'node:process'
import { createInterface } from 'node:readline/promises'
import { Command } from 'commander'
import { PdsAdminClient, resolveAdminConfig } from '../lib/pds-client.ts'
import type { AdminCommandDeps } from './create-invite-code.ts'

export type AccountCommandDeps = AdminCommandDeps & {
  prompt?: (question: string) => Promise<string>
  generatePassword?: () => string
}

function defaultGeneratePassword(): string {
  // Matches openssl rand -base64 30 | tr -d "=+/" | cut -c1-24
  return randomBytes(30)
    .toString('base64')
    .replace(/[=+/]/g, '')
    .slice(0, 24)
}

async function defaultPrompt(question: string): Promise<string> {
  const rl = createInterface({ input: defaultInput, output: defaultOutput })
  try {
    return (await rl.question(question)).trim()
  } finally {
    rl.close()
  }
}

function assertValidDid(did: string): void {
  if (!did.startsWith('did:')) {
    throw new Error('DID parameter must start with "did:".')
  }
}

function formatTable(rows: string[][]): string {
  if (rows.length === 0) return ''
  const colWidths = rows[0]!.map((_, colIdx) =>
    Math.max(...rows.map((row) => (row[colIdx] ?? '').length)),
  )
  return rows
    .map((row) =>
      row
        .map((cell, colIdx) =>
          colIdx === row.length - 1
            ? cell
            : cell.padEnd(colWidths[colIdx]! + 2),
        )
        .join(''),
    )
    .join('\n')
}

export function createAccountCommand(deps: AccountCommandDeps = {}): Command {
  const stdout = deps.stdout ?? ((line: string) => console.log(line))
  const prompt = deps.prompt ?? defaultPrompt
  const generatePassword = deps.generatePassword ?? defaultGeneratePassword

  const account = new Command('account').description(
    'Manage PDS user accounts',
  )

  account
    .command('list')
    .description('List accounts on this PDS')
    .option('--env-file <path>', 'path to PDS env file')
    .option('--url <url>', 'override PDS base URL')
    .action(async (opts: { envFile?: string; url?: string }) => {
      const config = resolveAdminConfig({
        envFile: opts.envFile,
        url: opts.url,
        env: deps.env,
      })
      const client = new PdsAdminClient(config, deps.fetch)

      const dids: string[] = []
      let cursor: string | undefined
      do {
        const res = await client.get<{
          repos: Array<{ did: string }>
          cursor?: string
        }>('com.atproto.sync.listRepos', { limit: 100, cursor })
        for (const repo of res.repos) {
          dids.push(repo.did)
        }
        cursor = res.cursor
      } while (cursor)

      const rows: string[][] = [['Handle', 'Email', 'DID']]
      for (const did of dids) {
        const info = await client.get<{
          handle?: string
          email?: string
          did: string
        }>('com.atproto.admin.getAccountInfo', { did }, { auth: true })
        rows.push([info.handle ?? '', info.email ?? '', info.did])
      }

      stdout(formatTable(rows))
    })

  account
    .command('create')
    .description('Create a new account')
    .argument('[email]', 'account email address')
    .argument('[handle]', 'account handle')
    .option('--password <password>', 'account password (generated if omitted)')
    .option('--env-file <path>', 'path to PDS env file')
    .option('--url <url>', 'override PDS base URL')
    .action(
      async (
        emailArg: string | undefined,
        handleArg: string | undefined,
        opts: { password?: string; envFile?: string; url?: string },
      ) => {
        const config = resolveAdminConfig({
          envFile: opts.envFile,
          url: opts.url,
          env: deps.env,
        })
        const client = new PdsAdminClient(config, deps.fetch)

        const email =
          emailArg ||
          (await prompt(`Enter an email address (e.g. alice@${config.hostname}): `))
        const handle =
          handleArg ||
          (await prompt(`Enter a handle (e.g. alice.${config.hostname}): `))

        if (!email || !handle) {
          throw new Error('Missing EMAIL and/or HANDLE parameters.')
        }

        const password = opts.password ?? generatePassword()
        const invite = await client.post<{ code: string }>(
          'com.atproto.server.createInviteCode',
          { useCount: 1 },
          { auth: true },
        )

        const created = await client.post<{ did: string }>(
          'com.atproto.server.createAccount',
          {
            email,
            handle,
            password,
            inviteCode: invite.code,
          },
        )

        stdout('')
        stdout('Account created successfully!')
        stdout('-----------------------------')
        stdout(`Handle   : ${handle}`)
        stdout(`DID      : ${created.did}`)
        stdout(`Password : ${password}`)
        stdout('-----------------------------')
        stdout('Save this password, it will not be displayed again.')
        stdout('')
      },
    )

  account
    .command('delete')
    .description('Delete an account specified by DID')
    .argument('<did>', 'DID of the account to delete')
    .option('-y, --yes', 'skip confirmation prompt')
    .option('--env-file <path>', 'path to PDS env file')
    .option('--url <url>', 'override PDS base URL')
    .action(
      async (
        did: string,
        opts: { yes?: boolean; envFile?: string; url?: string },
      ) => {
        assertValidDid(did)

        if (!opts.yes) {
          stdout('This action is permanent.')
          const answer = await prompt(
            `Are you sure you'd like to delete ${did}? [y/N] `,
          )
          if (!/^(y|yes)$/i.test(answer)) {
            return
          }
        }

        const config = resolveAdminConfig({
          envFile: opts.envFile,
          url: opts.url,
          env: deps.env,
        })
        const client = new PdsAdminClient(config, deps.fetch)

        await client.post(
          'com.atproto.admin.deleteAccount',
          { did },
          { auth: true },
        )

        stdout(`${did} deleted`)
      },
    )

  account
    .command('takedown')
    .description('Takedown an account specified by DID')
    .argument('<did>', 'DID of the account to take down')
    .option('--env-file <path>', 'path to PDS env file')
    .option('--url <url>', 'override PDS base URL')
    .action(async (did: string, opts: { envFile?: string; url?: string }) => {
      assertValidDid(did)
      const config = resolveAdminConfig({
        envFile: opts.envFile,
        url: opts.url,
        env: deps.env,
      })
      const client = new PdsAdminClient(config, deps.fetch)
      const ref = String(Math.floor(Date.now() / 1000))

      await client.post(
        'com.atproto.admin.updateSubjectStatus',
        {
          subject: {
            $type: 'com.atproto.admin.defs#repoRef',
            did,
          },
          takedown: {
            applied: true,
            ref,
          },
        },
        { auth: true },
      )

      stdout(`${did} taken down`)
    })

  account
    .command('untakedown')
    .description('Remove a takedown from an account specified by DID')
    .argument('<did>', 'DID of the account to untakedown')
    .option('--env-file <path>', 'path to PDS env file')
    .option('--url <url>', 'override PDS base URL')
    .action(async (did: string, opts: { envFile?: string; url?: string }) => {
      assertValidDid(did)
      const config = resolveAdminConfig({
        envFile: opts.envFile,
        url: opts.url,
        env: deps.env,
      })
      const client = new PdsAdminClient(config, deps.fetch)

      await client.post(
        'com.atproto.admin.updateSubjectStatus',
        {
          subject: {
            $type: 'com.atproto.admin.defs#repoRef',
            did,
          },
          takedown: {
            applied: false,
          },
        },
        { auth: true },
      )

      stdout(`${did} untaken down`)
    })

  account
    .command('reset-password')
    .description('Reset a password for an account specified by DID')
    .argument('<did>', 'DID of the account')
    .option('--password <password>', 'new password (generated if omitted)')
    .option('--env-file <path>', 'path to PDS env file')
    .option('--url <url>', 'override PDS base URL')
    .action(
      async (
        did: string,
        opts: { password?: string; envFile?: string; url?: string },
      ) => {
        assertValidDid(did)
        const config = resolveAdminConfig({
          envFile: opts.envFile,
          url: opts.url,
          env: deps.env,
        })
        const client = new PdsAdminClient(config, deps.fetch)
        const password = opts.password ?? generatePassword()

        await client.post(
          'com.atproto.admin.updateAccountPassword',
          { did, password },
          { auth: true },
        )

        stdout('')
        stdout(`Password reset for ${did}`)
        stdout(`New password: ${password}`)
        stdout('')
      },
    )

  return account
}
