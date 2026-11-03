// Creates a "Bandicroc Projector" shortcut on the desktop that starts the built app (out/).
// Run `npm run build` after code changes so the shortcut opens the latest version.
// Temporary until the real installer (PLAN 5.1) adds a Start-menu entry.
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const project = dirname(dirname(fileURLToPath(import.meta.url)))
const electron = join(project, 'node_modules', 'electron', 'dist', 'electron.exe')
if (!existsSync(electron)) throw new Error(`Electron not found at ${electron}. Run npm install first.`)

const ps = `
$desktop = [Environment]::GetFolderPath('Desktop')
$path = Join-Path $desktop 'Bandicroc Projector.lnk'
$link = (New-Object -ComObject WScript.Shell).CreateShortcut($path)
$link.TargetPath = $env:CM_ELECTRON
$link.Arguments = '"' + $env:CM_PROJECT + '"'
$link.WorkingDirectory = $env:CM_PROJECT
$link.IconLocation = $env:CM_ELECTRON + ',0'
$link.Description = 'Bandicroc Projector'
$link.Save()
Write-Output "Shortcut created: $path"
`
execFileSync('powershell', ['-NoProfile', '-Command', ps], {
  stdio: 'inherit',
  env: { ...process.env, CM_ELECTRON: electron, CM_PROJECT: project }
})
