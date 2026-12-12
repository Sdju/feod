import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { serve } from 'vitepress'

// Use the Chromium installation already used to test FEOD Shop in this workspace.
const requireShop = createRequire(new URL('../../examples/vue/spa/package.json', import.meta.url))
const { chromium } = requireShop('@playwright/test')
const frameworks = ['Vue', 'React', 'Angular', 'Svelte', 'Nuxt', 'Next', 'SvelteKit']
// Counts per selection: shop source files, tutorial blocks (including interactive trees).
const pages = {
  'base/project-example': [3, 1],
  'base/introduction': [1, 1],
  'base/extensions': [0, 1],
  'structure/app': [2, 2],
  'structure/pages': [1, 5],
  'structure/modules': [2, 1],
  'structure/common': [1, 2],
  'structure/global': [1, 1],
  'examples/basic-module': [0, 2],
  'examples/migration': [0, 1],
  'linting/eslint': [1, 0],
  'examples/frameworks': [0, 2],
  'articles/module-links': [1, 0],
}

const routeExamples = {
  vue: 'RouteRecordRaw', react: 'useParams', angular: 'loadComponent',
  svelte: 'new Navigo', nuxt: 'useFetch', next: 'next/navigation', sveltekit: 'PageServerLoad',
}

test('tutorial variants and shop sources switch and survive hydration on desktop and mobile', async t => {
  const root = fileURLToPath(new URL('../', import.meta.url))
  const { server } = await serve({ root, port: 0 })
  t.after(() => server.close())
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })

  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 })
    for (const [path, [sourceCount, tutorialCount]] of Object.entries(pages)) {
      await page.goto(`http://127.0.0.1:${server.address().port}/${path}.html`, { waitUntil: 'networkidle' })
      const sources = page.locator('.shop-source:visible')
      const selected = await page.evaluate(() => localStorage.getItem('feod-framework'))
      assert.equal(await page.locator('[data-example]:visible').first().getAttribute('data-example'), selected ?? 'vue', path)
      for (const [index, label] of frameworks.entries()) {
        const id = label.toLowerCase()
        await page.locator('.framework-switcher__button:visible').click()
        const option = page.locator('.framework-switcher__item:visible').nth(index)
        assert.equal(await option.innerText(), label)
        assert.ok(await page.locator('.framework-switcher__menu:visible').evaluate(menu => {
          const rect = menu.getBoundingClientRect()
          return rect.left >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight
        }), 'Menu outside viewport')
        await option.click()
        const button = page.locator('.framework-switcher__button:visible')
        assert.equal(await button.getAttribute('title'), label)
        assert.equal(await button.getAttribute('aria-label'), `Фреймворк: ${label}`)
        const tutorial = page.locator('.framework-example:visible')
        assert.equal(await tutorial.count(), tutorialCount, path)
        for (const block of await tutorial.all()) {
          assert.equal(await block.getAttribute('data-example'), id, path)
          assert.ok(await block.locator('pre code, .file-tree').count(), path)
        }
        if (path === 'structure/pages') {
          assert.ok((await tutorial.first().locator('pre code').innerText()).includes(routeExamples[id]), id)
        }
        if (path === 'base/introduction') {
          assert.ok((await tutorial.locator('.file-tree').innerText()).includes('Cart'), id)
        }
        if (path === 'examples/basic-module') {
          assert.ok((await tutorial.first().innerText()).includes('userApi.create'), id)
        }
        const tree = tutorial.locator('.code-view:visible')
        if (await tree.count()) {
          const sidebar = tree.locator('.code-view__sidebar')
          if (!(await sidebar.isVisible())) {
            await tree.getByLabel('Показать список файлов').click()
          }
          const footer = path === 'structure/app' && id === 'svelte'
          const file = footer
            ? sidebar.getByText('AppFooter.svelte', { exact: true })
            : sidebar.locator('.file-tree-node__name--selectable:visible').first()
          const filename = (await file.innerText()).trim()
          const icon = await file.locator('..').locator('.file-tree-node__icon--type svg').innerHTML()
          await file.click()
          await tree.locator('.code-view__editor pre code:visible').first().waitFor({ timeout: 3000 })
          assert.ok((await tree.locator('.code-view__tab--active').innerText()).includes(filename), path)
          const tabIcon = tree.locator('.code-view__tab--active .code-view__tab-icon svg')
          assert.equal(await tabIcon.innerHTML(), icon, filename)
          if (footer) {
            assert.ok(!((await tabIcon.getAttribute('class')) ?? '').includes('lucide-file'))
            const code = await tree.locator('.code-view__editor pre code:visible').innerText()
            assert.match(code, /<footer[^>]*>\s*\n +<p>/)
          }
        }
        if (path === 'structure/app' && id === 'svelte') {
          const scroll = await sources.first().locator('.line-numbers-mode').evaluate(block => {
            const pre = block.querySelector('pre')
            const numbers = block.querySelector('.line-numbers-wrapper')
            block.scrollTop = 100
            return [block.scrollTop, getComputedStyle(pre).overflowY,
              Math.round(numbers.getBoundingClientRect().top - pre.getBoundingClientRect().top)]
          })
          assert.deepEqual(scroll, [100, 'visible', 0])
        }
        const files = await sources.evaluateAll(nodes => nodes.map(node => ({
          id: node.dataset.example,
          code: node.querySelector('pre code')?.textContent.trim(),
        })))
        assert.equal(files.length, sourceCount, path)
        assert.ok(files.every(file => file.id === id && file.code), `${path} / ${id}`)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path)
      }
      assert.deepEqual(errors, [], path)
    }
  }
})
