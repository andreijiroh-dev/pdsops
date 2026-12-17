import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createProgram } from './cli.ts'

describe('pdsops CLI', () => {
  it('registers serve and pdsadmin subcommands', () => {
    const program = createProgram()
    const commandNames = program.commands.map((cmd) => cmd.name())
    assert.deepEqual(commandNames, [
      'serve',
      'account',
      'create-invite-code',
      'request-crawl',
    ])
  })

  it('invokes runPds when running serve', async () => {
    let called = false
    const program = createProgram({
      serve: {
        runPds: async () => {
          called = true
        },
      },
    })

    await program.parseAsync(['serve'], { from: 'user' })
    assert.equal(called, true)
  })
})
