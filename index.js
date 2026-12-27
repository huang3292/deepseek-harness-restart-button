/**
 * Host half of the restart button plugin.
 *
 * Desktop mode disables dshmarket's allowRestart (the Electron shell owns the
 * process lifecycle), so we cannot rely on /dsh-market/restart. Instead this
 * host half exposes a tiny HTTP endpoint that spawns the bundled
 * dsh-restart.ps1 script to perform a true process-level restart.
 *
 * The browser half calls POST /api/local/deepseek-harness-restart/restart.
 */
import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SCRIPT = path.join(__dirname, 'dsh-restart.ps1')

export function apply(ctx) {
  // Only register when webServer is available (desktop profile).
  ctx.inject(['webServer'], (scope) => {
    scope.effect(() => {
      const route = {
        method: 'POST',
        path: '/api/local/deepseek-harness-restart/restart',
        handler(req, res) {
          // Same-origin check: only accept requests from the DSH GUI itself.
          const origin = req.headers['origin'] || req.headers['referer'] || ''
          if (origin && !origin.startsWith('http://127.0.0.1') && !origin.startsWith('http://localhost')) {
            res.writeHead(403, { 'content-type': 'application/json' })
            res.end(JSON.stringify({ error: 'forbidden' }))
            return
          }

          // Spawn PowerShell detached so it survives after this process exits.
          try {
            const child = spawn(
              'powershell.exe',
              ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', SCRIPT],
              { detached: true, stdio: 'ignore', windowsHide: true }
            )
            child.unref()

            res.writeHead(202, { 'content-type': 'application/json' })
            res.end(JSON.stringify({ ok: true, message: 'restart initiated' }))
          } catch (err) {
            res.writeHead(500, { 'content-type': 'application/json' })
            res.end(JSON.stringify({ error: err.message || String(err) }))
          }
        },
      }

      scope.webServer.register(route)
      return () => {
        try { scope.webServer.unregister?.(route) } catch {}
      }
    }, 'deepseek-harness-restart: http route')
  })
}
