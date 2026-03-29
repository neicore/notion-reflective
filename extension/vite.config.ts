import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'
import { copyFileSync, mkdirSync, existsSync } from 'fs'
import type { Plugin } from 'vite'

// Plugin to copy static files needed by the Chrome extension into dist/
function copyExtensionFiles(): Plugin {
  return {
    name: 'copy-extension-files',
    closeBundle() {
      // Copy manifest.json
      copyFileSync(
        resolve(__dirname, 'manifest.json'),
        resolve(__dirname, 'dist/manifest.json')
      )

      // Copy icons if they exist
      const iconsDir = resolve(__dirname, 'public/icons')
      const distIconsDir = resolve(__dirname, 'dist/icons')
      if (existsSync(iconsDir)) {
        mkdirSync(distIconsDir, { recursive: true })
        for (const size of [16, 48, 128]) {
          const src = resolve(iconsDir, `icon${size}.png`)
          if (existsSync(src)) {
            copyFileSync(src, resolve(distIconsDir, `icon${size}.png`))
          }
        }
      }

      // Fix HTML paths: Vite puts HTML in dist/src/sidebar/ but extension expects dist/sidebar/index.html
      // Move the generated HTML files to the right place
      const htmlMoves: [string, string][] = [
        ['dist/src/sidebar/index.html', 'dist/sidebar/index.html'],
        ['dist/src/popup/popup.html', 'dist/popup/popup.html'],
      ]
      for (const [src, dest] of htmlMoves) {
        const srcPath = resolve(__dirname, src)
        const destPath = resolve(__dirname, dest)
        if (existsSync(srcPath)) {
          mkdirSync(resolve(destPath, '..'), { recursive: true })
          copyFileSync(srcPath, destPath)
        }
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), copyExtensionFiles()],
  resolve: {
    alias: {
      '@reflective/shared': resolve(__dirname, '../shared/types.ts'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        'background/service-worker': resolve(__dirname, 'src/background/service-worker.ts'),
        'content/content': resolve(__dirname, 'src/content/content.ts'),
        'sidebar/index': resolve(__dirname, 'src/sidebar/index.html'),
        'popup/popup': resolve(__dirname, 'src/popup/popup.html'),
      },
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'chunks/[name]-[hash].js',
        assetFileNames: '[name][extname]',
      },
    },
  },
})
