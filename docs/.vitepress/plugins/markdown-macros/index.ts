import fs from 'node:fs'
import path from 'node:path'
import { format } from 'prettier'
import * as svelte from 'prettier-plugin-svelte'
import type { Plugin } from 'vite'
import { FRAMEWORKS } from '../../frameworks'
import { renderShop } from './shop'
import { renderCodeView } from './code-view'
import { renderFileTree } from './file-tree'
import { collectSourceFiles, scanSourceDir } from './scan-dir'

const MACRO_RE = /<!--\s*@include(?:\s+([a-z-]+))?:\s*([^\s?]+)(?:\?([a-z-]+))?\s*-->/g

type MacroMode = 'code-view' | 'file-tree' | 'shop' | 'variants' | 'components'

interface MacroExpandResult {
  content: string
  watchFiles: string[]
}

function resolveIncludePath(includePath: string, currentFile: string, srcDir: string): string {
  if (includePath.startsWith('@/')) {
    return path.join(srcDir, includePath.slice(2))
  }

  return path.resolve(path.dirname(currentFile), includePath)
}

function getMacroMode(explicitMode?: string, queryMode?: string): MacroMode | null {
  const mode = explicitMode ?? queryMode
  if (mode === 'components' || mode === 'variants' || mode === 'shop' || mode === 'code-view' || mode === 'file-tree') return mode
  return null
}

function expandMacro(
  mode: MacroMode,
  includePath: string,
  currentFile: string,
  srcDir: string,
): MacroExpandResult {
  if (mode === 'shop') return renderShop(includePath, srcDir)
  const resolvedPath = resolveIncludePath(includePath, currentFile, srcDir)

  if (mode === 'variants' || mode === 'components') {
    // Each tutorial has a real file for every selection. Missing variants fail the build.
    const watchFiles = FRAMEWORKS.map(({ id, base }) =>
      path.join(resolvedPath, (mode === 'components' ? base : id) + '.md'))
    const blocks = FRAMEWORKS.map(({ id, label }, index) => [
      `<div class="framework-example" data-example="${id}">`,
      '',
      `**${label}**`,
      '',
      fs.readFileSync(watchFiles[index], 'utf8').trim(),
      '',
      '</div>',
    ])
    return { content: blocks.map(block => block.join('\n')).join('\n\n'), watchFiles }
  }

  if (!fs.existsSync(resolvedPath)) {
    console.warn(`[feod-markdown-macros] Path not found: ${includePath} (resolved: ${resolvedPath})`)
    return {
      content: `<!-- @include ${mode}: ${includePath} (not found) -->`,
      watchFiles: [],
    }
  }

  const stat = fs.statSync(resolvedPath)

  if (!stat.isDirectory()) {
    if (mode === 'file-tree') {
      console.warn(`[feod-markdown-macros] file-tree expects a directory: ${includePath}`)
      return {
        content: `<!-- @include file-tree: ${includePath} (not a directory) -->`,
        watchFiles: [],
      }
    }

    return {
      content: fs.readFileSync(resolvedPath, 'utf-8'),
      watchFiles: [resolvedPath],
    }
  }

  const { nodes } = scanSourceDir(resolvedPath)

  return {
    content: mode === 'code-view' ? renderCodeView(nodes) : renderFileTree(nodes),
    watchFiles: collectSourceFiles(resolvedPath),
  }
}

const parsers: Record<string, string> = {
  ts: 'typescript',
  tsx: 'typescript',
  js: 'babel',
  jsx: 'babel',
  html: 'angular',
  vue: 'vue',
  svelte: 'svelte',
  css: 'css',
  scss: 'scss',
  json: 'json',
}

// Format before highlighting. Leave annotated examples alone: their notes use source line numbers.
async function formatExamples(markdown: string) {
  const fences = /^```(\w+)\r?\n([\s\S]*?)^```$/gm
  const blocks = await Promise.all(Array.from(markdown.matchAll(fences), async ([block, language, code]) => {
    if (!Object.hasOwn(parsers, language)) return block
    const formatted = await format(code, {
      parser: parsers[language],
      plugins: language === 'svelte' ? [svelte] : [],
      printWidth: 80,
      singleQuote: true,
      semi: false,
      htmlWhitespaceSensitivity: 'ignore',
    })
    return '```' + language + '\n' + formatted + '```'
  }))
  let index = 0
  return markdown.replace(fences, () => blocks[index++])
}

async function expandMacros(src: string, currentFile: string, srcDir: string): Promise<MacroExpandResult> {
  const watchFiles = new Set<string>()
  const blocks = await Promise.all(Array.from(src.matchAll(MACRO_RE), async ([match, explicitMode, includePath, queryMode]) => {
    const mode = getMacroMode(explicitMode, queryMode)
    if (!mode) return match

    const result = expandMacro(mode, includePath, currentFile, srcDir)
    for (const file of result.watchFiles) watchFiles.add(file)

    if (mode === 'shop' || mode === 'variants' || mode === 'components') {
      return formatExamples(result.content)
    }
    return result.content
  }))

  let index = 0
  return {
    content: src.replace(MACRO_RE, () => blocks[index++]),
    watchFiles: [...watchFiles],
  }
}

export function feodMarkdownMacros(srcDir: string): Plugin {
  return {
    name: 'feod-markdown-macros',
    enforce: 'pre',
    transform: {
      async handler(code, id) {
        if (!id.endsWith('.md')) return

        const { content, watchFiles } = await expandMacros(code, id, srcDir)
        if (content === code) return

        for (const file of watchFiles) {
          this.addWatchFile(file)
        }

        return {
          code: content,
          map: null,
        }
      },
    },
    handleHotUpdate({ file, server }) {
      if (!file.endsWith('.feod') && !file.endsWith('_meta.json') && !/\.(ts|vue|svelte|js|tsx|jsx|css|html|json)$/.test(file)) {
        return
      }

      const modules = [...server.moduleGraph.idToModuleMap.values()].filter((mod) => {
        return mod.id?.endsWith('.md') && (mod.id.includes('/structure/') || mod.id.includes('/base/') || mod.id.includes('/linting/'))
      })

      if (modules.length === 0) return

      for (const mod of modules) {
        server.moduleGraph.invalidateModule(mod)
      }

      return modules
    },
  }
}
