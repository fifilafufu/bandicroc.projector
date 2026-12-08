import { cpSync, existsSync, readFileSync, statSync } from 'node:fs'
import { join, normalize, resolve, sep } from 'node:path'
import { defineConfig } from 'electron-vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const PDFJS_DIR = resolve(__dirname, 'node_modules/pdfjs-dist')
const PDFJS_ASSETS = ['cmaps', 'standard_fonts', 'wasm', 'iccs']

/** Serves pdf.js's fonts, CMaps and image decoders at ./pdfjs/ in dev, and copies them into the build. */
function pdfjsAssets(): Plugin {
  return {
    name: 'pdfjs-assets',
    configureServer(server) {
      server.middlewares.use('/pdfjs', (req, res, next) => {
        const path = normalize(join(PDFJS_DIR, decodeURIComponent((req.url ?? '').split('?')[0])))
        const allowed = PDFJS_ASSETS.some((dir) => path.startsWith(join(PDFJS_DIR, dir) + sep))
        if (!allowed || !existsSync(path) || !statSync(path).isFile()) return next()
        if (path.endsWith('.wasm')) res.setHeader('Content-Type', 'application/wasm')
        res.end(readFileSync(path))
      })
    },
    writeBundle(options) {
      for (const dir of PDFJS_ASSETS) cpSync(join(PDFJS_DIR, dir), join(options.dir!, 'pdfjs', dir), { recursive: true })
    }
  }
}

export default defineConfig({
  main: {
    build: { minify: true, externalizeDeps: false, rollupOptions: { input: resolve(__dirname, 'electron/main.ts') } }
  },
  preload: {
    build: { minify: true, externalizeDeps: false, rollupOptions: { input: { preload: resolve(__dirname, 'electron/preload.ts'), snipPreload: resolve(__dirname, 'electron/snipPreload.ts') } } }
  },
  renderer: {
    root: 'src',
    build: { minify: true, rollupOptions: { input: resolve(__dirname, 'src/index.html') } },
    plugins: [react(), pdfjsAssets()]
  }
})
