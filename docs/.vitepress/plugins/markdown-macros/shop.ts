import fs from 'node:fs'
import path from 'node:path'
import { FRAMEWORKS, type FrameworkId } from '../../frameworks'
import { renderCodeView } from './code-view'
import { scanSourceDir, collectSourceFiles } from './scan-dir'
import { renderFileTree } from './file-tree'
import type { ScannedNode } from './types'

const shops = {
  vue: ['vue/spa', 'app/entry.ts', 'pages/cart.vue', 'MainButton.vue', 'globals/vue-router.d.ts', 'CartView.vue'],
  react: ['react/spa', 'app/entry.tsx', 'pages/cart.tsx', 'MainButton.tsx', 'globals/env.d.ts', 'CartView.tsx'],
  angular: ['angular/spa', 'app/app.config.ts', 'pages/cart.page.ts', 'main-button.component.ts', 'tsconfig.app.json', 'cart-view.component.ts'],
  svelte: ['svelte/spa', 'app/App.svelte', 'pages/cart.svelte', 'MainButton.svelte', 'globals/env.d.ts', 'CartView.svelte'],
  nuxt: ['vue/nuxt', 'app/app.vue', 'pages/cart.vue', 'MainButton.vue', 'tsconfig.json', 'CartView.vue'],
  next: ['react/next', 'app/layout.tsx', 'screens/cart.tsx', 'MainButton.tsx', 'globals/env.d.ts', 'CartView.tsx'],
  sveltekit: ['svelte/kit', 'routes/+layout.svelte', 'pages/cart.svelte', 'MainButton.svelte', 'globals/env.d.ts', 'CartView.svelte'],
} as const

const profiles: Record<FrameworkId, string> = {
  vue: 'modules/User/routes.ts',
  angular: 'modules/User/routes.ts',
  react: 'modules/User/routes.ts',
  svelte: 'pages/profile.svelte',
  nuxt: 'pages/profile.vue',
  next: 'app/profile/page.tsx',
  sveltekit: 'routes/profile/+page.svelte',
}

function projectTree(files: string[]) {
  const nodes: ScannedNode[] = []
  for (const file of files) {
    let siblings = nodes
    const parts = file.split('/')
    for (const [index, name] of parts.entries()) {
      let node = siblings.find(child => child.name === name)
      if (!node) {
        node = {
          name, path: parts.slice(0, index + 1).join('/'),
          type: index === parts.length - 1 ? 'file' : 'folder',
          children: [], order: null, meta: {},
        }
        siblings.push(node)
      }
      siblings = node.children
    }
  }
  return renderFileTree(nodes)
}

export function renderShop(section: string, srcDir: string) {
  const watchFiles: string[] = []
  const blocks = FRAMEWORKS.map(({ id, label }) => {
    const [dir, app, page, button, globals, view] = shops[id]
    const lib = id === 'sveltekit' ? 'src/lib' : 'src'
    if (section === 'start' || section === 'check') {
      const manifest = path.resolve(srcDir, '../examples', dir, 'package.json')
      watchFiles.push(manifest)
      const { name, scripts } = JSON.parse(fs.readFileSync(manifest, 'utf8'))
      const tasks = section === 'start'
        ? ['build', 'dev']
        : ['lint', 'lint:oxlint', 'test:architecture', 'test:e2e']
      for (const task of tasks) {
        if (!scripts[task]) throw new Error(`Missing ${task} script in ${name}`)
      }
      const run = 'pnpm --filter ' + name
      const commands = section === 'start'
        ? ['pnpm install --frozen-lockfile', run + '... build', run + ' dev']
        : [
            run + ' lint', run + ' lint:oxlint', run + ' test:architecture',
            run + ' exec playwright install chromium',
            'CI=true ' + run + ' test:e2e --project=chromium',
          ]
      return [
        `<div class="framework-example" data-example="${id}">`, '',
        `**${label}**`, '', '```sh', ...commands, '```', '', '</div>',
      ].join('\n')
    }
    const files: Record<string, string> = {
      buyer: id === 'react' ? 'src/app/router.tsx'
        : id === 'angular' ? 'src/app/app.config.ts' : `${lib}/${page}`,
      eslint: 'eslint.config.js',
      app: `src/${app}`,
      profile: `src/${profiles[id]}`,
      pages: `${lib}/${page}`,
      modules: `${lib}/modules/Cart/index.ts`,
      common: `${lib}/common/ui/${button}`,
      global: globals.endsWith('.json') ? globals : `${lib}/${globals}`,
      checkout: `${lib}/modules/Cart/ui/${view}`,
    }
    if (section.startsWith('layer-')) {
      const layer = section.slice('layer-'.length)
      const folders: Record<string, string> = {
        app: path.dirname(files.app),
        pages: path.dirname(files.pages),
        modules: lib + '/modules/Cart',
        common: lib + '/common',
      }
      const folder = folders[layer]
      if (!folder) throw new Error('Unknown shop layer: ' + layer)
      const root = path.resolve(srcDir, '../examples', dir, folder)
      const { nodes } = scanSourceDir(root)
      watchFiles.push(...collectSourceFiles(root))
      return [
        `<div class="framework-example" data-example="${id}">`, '',
        `**${label}** · \`examples/${dir}/${folder}/\``, '', renderCodeView(nodes), '', '</div>',
      ].join('\n')
    }
    if (section === 'tree') {
      const entries = [...new Set(Object.values(files))]
      for (const entry of entries) {
        const source = path.resolve(srcDir, '../examples', dir, entry)
        fs.accessSync(source)
        watchFiles.push(source)
      }
      return [
        `<div class="framework-example" data-example="${id}">`, '',
        `**${label}** · \`examples/${dir}\``, '', projectTree(entries), '', '</div>',
      ].join('\n')
    }
    if (!Object.hasOwn(files, section)) throw new Error(`Unknown shop section: ${section}`)
    const file = `examples/${dir}/${files[section]}`
    const absolute = path.resolve(srcDir, '..', file)
    // Read the actual file so a renamed or removed example breaks the docs build.
    const source = fs.readFileSync(absolute, 'utf8').trimEnd()
    watchFiles.push(absolute)
    const language = path.extname(file).slice(1)
    return [
      `<div class="shop-source" data-example="${id}">`, '',
      `**${label}** · [\`${file}\`](https://github.com/Sdju/feod/blob/main/${file})`, '',
      '```' + language, source, '```', '', '</div>',
    ].join('\n')
  })
  return { content: blocks.join('\n\n'), watchFiles }
}
