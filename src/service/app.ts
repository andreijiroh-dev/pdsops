import type { AtIdentifierString } from '@atproto/lex'
import { httpLogger, type PDS } from '@atproto/pds'
import { Hono } from 'hono'

export function createServiceApp(pds: PDS): Hono {
  const app = new Hono()

  app.get('/tls-check', async (c) => {
    try {
      const domain = c.req.query('domain')
      if (!domain) {
        return c.json(
          {
            error: 'InvalidRequest',
            message: 'bad or missing domain query param',
          },
          400,
        )
      }

      if (domain === pds.ctx.cfg.service.hostname) {
        return c.json({ success: true })
      }

      const isHostedHandle = pds.ctx.cfg.identity.serviceHandleDomains.some(
        (avail) => domain.endsWith(avail),
      )
      if (!isHostedHandle) {
        return c.json(
          {
            error: 'InvalidRequest',
            message: 'handles are not provided on this domain',
          },
          400,
        )
      }

      const account = await pds.ctx.accountManager.getAccount(
        domain as AtIdentifierString,
      )
      if (!account) {
        return c.json(
          {
            error: 'NotFound',
            message: 'handle not found for this domain',
          },
          404,
        )
      }

      return c.json({ success: true })
    } catch (err) {
      httpLogger.error({ err }, 'check handle failed')
      return c.json(
        {
          error: 'InternalServerError',
          message: 'Internal Server Error',
        },
        500,
      )
    }
  })

  return app
}
