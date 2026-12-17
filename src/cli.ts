import { Command } from 'commander'
import pkg from '../package.json' with { type: 'json' }
import {
  type AccountCommandDeps,
  createAccountCommand,
} from './commands/account.ts'
import {
  type AdminCommandDeps,
  createInviteCodeCommand,
} from './commands/create-invite-code.ts'
import { createRequestCrawlCommand } from './commands/request-crawl.ts'
import { createServeCommand, type ServeCommandDeps } from './commands/serve.ts'

export type CliDeps = {
  serve?: ServeCommandDeps
  account?: AccountCommandDeps
  createInviteCode?: AdminCommandDeps
  requestCrawl?: AdminCommandDeps
}

export function createProgram(deps: CliDeps = {}): Command {
  const program = new Command()
    .name('pdsops')
    .description('Unified CLI for running and managing an AT Proto PDS')
    .version(pkg.version)

  program.addCommand(createServeCommand(deps.serve))
  program.addCommand(createAccountCommand(deps.account))
  program.addCommand(createInviteCodeCommand(deps.createInviteCode))
  program.addCommand(createRequestCrawlCommand(deps.requestCrawl))

  return program
}
