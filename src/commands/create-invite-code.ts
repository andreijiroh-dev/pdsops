import { Command } from 'commander'
import {
  type FetchLike,
  PdsAdminClient,
  resolveAdminConfig,
} from '../lib/pds-client.ts'

export type AdminCommandDeps = {
  fetch?: FetchLike
  stdout?: (line: string) => void
  stderr?: (line: string) => void
  env?: Record<string, string | undefined>
}

export function createInviteCodeCommand(deps: AdminCommandDeps = {}): Command {
  const stdout = deps.stdout ?? ((line: string) => console.log(line))

  return new Command('create-invite-code')
    .description('Create a new invite code')
    .option('-n, --use-count <count>', 'number of uses for the invite code', '1')
    .option('--for-account <did>', 'assign invite code to a specific DID')
    .option('--env-file <path>', 'path to PDS env file')
    .option('--url <url>', 'override PDS base URL')
    .action(
      async (opts: {
        useCount: string
        forAccount?: string
        envFile?: string
        url?: string
      }) => {
        const useCount = Number.parseInt(opts.useCount, 10)
        if (!Number.isInteger(useCount) || useCount < 1) {
          throw new Error('--use-count must be a positive integer')
        }

        const config = resolveAdminConfig({
          envFile: opts.envFile,
          url: opts.url,
          env: deps.env,
        })
        const client = new PdsAdminClient(config, deps.fetch)
        const res = await client.post<{ code: string }>(
          'com.atproto.server.createInviteCode',
          {
            useCount,
            ...(opts.forAccount ? { forAccount: opts.forAccount } : {}),
          },
          { auth: true },
        )

        stdout(res.code)
      },
    )
}
