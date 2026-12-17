import { Command } from 'commander'
import {
  PdsAdminClient,
  resolveAdminConfig,
  resolveBaseUrl,
} from '../lib/pds-client.ts'
import type { AdminCommandDeps } from './create-invite-code.ts'

export function createRequestCrawlCommand(
  deps: AdminCommandDeps = {},
): Command {
  const stdout = deps.stdout ?? ((line: string) => console.log(line))

  return new Command('request-crawl')
    .description('Request a crawl from one or more relay hosts')
    .argument(
      '[hosts]',
      'comma-separated relay hosts (defaults to PDS_CRAWLERS)',
    )
    .option('--env-file <path>', 'path to PDS env file')
    .option('--url <url>', 'override PDS base URL')
    .action(
      async (
        hostsArg: string | undefined,
        opts: { envFile?: string; url?: string },
      ) => {
        const config = resolveAdminConfig({
          envFile: opts.envFile,
          url: opts.url,
          env: deps.env,
        })

        const rawHosts = hostsArg || config.crawlers
        if (!rawHosts) {
          throw new Error(
            'Missing relay host parameter (pass <hosts> or set PDS_CRAWLERS)',
          )
        }

        const hosts = rawHosts
          .split(',')
          .map((h) => h.trim())
          .filter(Boolean)

        const client = new PdsAdminClient(config, deps.fetch)

        for (const rawHost of hosts) {
          stdout(`Requesting crawl from ${rawHost}`)
          const baseUrl = resolveBaseUrl(rawHost)
          await client.post(
            'com.atproto.sync.requestCrawl',
            { hostname: config.hostname },
            { baseUrl },
          )
        }

        stdout('done')
      },
    )
}
