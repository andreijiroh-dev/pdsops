import { PDS, readEnv } from '@atproto/pds'
import pkg from '@atproto/pds/package.json' with { type: 'json' }
import { getRequestListener } from '@hono/node-server'
import { createServiceApp } from './app.ts'

// Matches docker tag used in Bluesky's reference compose file, may deviate from @atproto/pds version.
export const DISTRO_VER = '0.4'

export function runPds() {
  return PDS.run({
    env: getEnv(),
    onCreated: (pds) => {
      const serviceApp = createServiceApp(pds)
      const listener = getRequestListener(serviceApp.fetch)

      // Mount Hono routes explicitly on pds.app so Express preserves req.url
      pds.app.get('/tls-check', listener)
    },
  })
}

export function getEnv() {
  const env = readEnv()
  env.version ||= ver(DISTRO_VER, pkg.version)
  applyInviteConfig(env)
  return env
}

// Disabling invite codes lets anyone on the internet script account creation
// on this PDS, which is routinely abused for spam and bot networks. The only
// supported way to turn invites off is PDS_UNSAFE_DISABLE_INVITE_CODES=true,
// and it is intended for local development and testing only. The legacy
// PDS_INVITE_REQUIRED=false is still honored for backwards compatibility, but
// is deprecated and warns loudly.
function applyInviteConfig(env: ReturnType<typeof readEnv>) {
  const unsafeDisable = process.env.PDS_UNSAFE_DISABLE_INVITE_CODES
  const unsafeSet = unsafeDisable === 'true' || unsafeDisable === '1'
  const legacySet = env.inviteRequired === false

  if (unsafeSet && env.inviteRequired === true) {
    throw new Error(
      'Conflicting invite configuration: PDS_UNSAFE_DISABLE_INVITE_CODES=true ' +
        'and PDS_INVITE_REQUIRED=true are both set. Remove one of them.',
    )
  }

  if (!unsafeSet && !legacySet) {
    env.inviteRequired = true
    return
  }

  env.inviteRequired = false
  console.warn(
    [
      '',
      '################################################################',
      '#  WARNING: INVITE CODES ARE DISABLED ON THIS PDS (UNSAFE)     #',
      '################################################################',
      '#  Anyone on the internet can create accounts on this server   #',
      '#  with an automated script. Open PDSes are routinely abused   #',
      '#  for spam and bot networks, and Relays may throttle or block #',
      '#  hosts whose account counts grow abnormally fast.            #',
      '#                                                              #',
      '#  Only use this for local development or testing. To allow    #',
      '#  public signups, keep invite codes required and issue them   #',
      '#  from your own signup flow                                   #',
      '################################################################',
      legacySet && !unsafeSet
        ? '#  PDS_INVITE_REQUIRED=false is deprecated. If you truly need  #\n' +
          '#  this, set PDS_UNSAFE_DISABLE_INVITE_CODES=true instead.     #\n' +
          '################################################################'
        : null,
      '',
    ]
      .filter((line) => line !== null)
      .join('\n'),
  )
}

// e.g. ver('0.4', '0.5.1') -> '0.4.5001'
export function ver(base: `${string}.${string}`, pkgver: string): string {
  const parts = pkgver.split('.')
  if (parts.length !== 3) return pkgver
  const [major, minor, patch] = parts
  if (major !== '0') return pkgver
  if (!minor || minor === '0') return pkgver
  if (!patch) return pkgver
  return `${base}.${minor}${patch.padStart(3, '0')}`
}
