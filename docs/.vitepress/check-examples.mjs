import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { serve } from 'vitepress'

// Use the Chromium installation already used to test FEOD Shop in this workspace.
const requireShop = createRequire(new URL('../../examples/vue/spa/package.json', import.meta.url))
const { chromium } = requireShop('@playwright/test')
const frameworks = ['vue', 'react', 'angular', 'svelte', 'nuxt', 'next', 'sveltekit']
const pages = [
  'base/project-example', 'base/introduction',
  'structure/app', 'structure/pages', 'structure/modules', 'structure/common', 'structure/global',
]

test('shop sources switch and survive hydration on desktop and mobile', async t => {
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
    for (const path of pages) {
      await page.goto(`http://127.0.0.1:${server.address().port}/${path}.html`, { waitUntil: 'networkidle' })
      const sources = page.locator('.shop-source:visible')
      const selected = await page.evaluate(() => localStorage.getItem('feod-framework'))
      assert.equal(await sources.first().getAttribute('data-example'), selected ?? 'vue', path)
      for (const [index, id] of frameworks.entries()) {
        await page.locator('.framework-switcher__button:visible').click()
        await page.locator('.framework-switcher__item:visible').nth(index).click()
        const files = await sources.evaluateAll(nodes => nodes.map(node => ({
          id: node.dataset.example,
          code: node.querySelector('pre code')?.textContent.trim(),
        })))
        assert.equal(files.length, path === 'base/project-example' ? 3 : 1, path)
        assert.ok(files.every(file => file.id === id && file.code), `${path} / ${id}`)
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path)
      }
      assert.deepEqual(errors, [], path)
    }
  }
})
