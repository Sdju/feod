import fs from 'node:fs'
import path from 'node:path'

const shops = {
  vue: ['Vue', 'vue/spa', 'app/entry.ts', 'pages/cart.vue', 'MainButton.vue', 'globals/vue-router.d.ts', 'CartView.vue'],
  react: ['React', 'react/spa', 'app/entry.tsx', 'pages/cart.tsx', 'MainButton.tsx', 'globals/env.d.ts', 'CartView.tsx'],
  angular: ['Angular', 'angular/spa', 'app/app.config.ts', 'pages/cart.page.ts', 'main-button.component.ts', 'tsconfig.app.json', 'cart-view.component.ts'],
  svelte: ['Svelte', 'svelte/spa', 'app/App.svelte', 'pages/cart.svelte', 'MainButton.svelte', 'globals/env.d.ts', 'CartView.svelte'],
  nuxt: ['Nuxt', 'vue/nuxt', 'app/app.vue', 'pages/cart.vue', 'MainButton.vue', 'tsconfig.json', 'CartView.vue'],
  next: ['Next', 'react/next', 'app/layout.tsx', 'screens/cart.tsx', 'MainButton.tsx', 'globals/env.d.ts', 'CartView.tsx'],
  sveltekit: ['SvelteKit', 'svelte/kit', 'routes/+layout.svelte', 'pages/cart.svelte', 'MainButton.svelte', 'globals/env.d.ts', 'CartView.svelte'],
} as const

export function renderShop(section: string, srcDir: string) {
  const watchFiles: string[] = []
  const blocks = Object.entries(shops).map(([id, [label, dir, app, page, button, globals, view]]) => {
    const lib = id === 'sveltekit' ? 'src/lib' : 'src'
    const files: Record<string, string> = {
      app: `src/${app}`,
      pages: `${lib}/${page}`,
      modules: `${lib}/modules/Cart/index.ts`,
      common: `${lib}/common/ui/${button}`,
      global: globals.endsWith('.json') ? globals : `${lib}/${globals}`,
      checkout: `${lib}/modules/Cart/ui/${view}`,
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
