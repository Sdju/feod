import type { Component } from 'vue'
import IconFile from '~icons/lucide/file'
import IconVue from '~icons/devicon/vuejs'
import IconTypeScript from '~icons/devicon/typescript'
import IconJavaScript from '~icons/devicon/javascript'
import IconHtml from '~icons/devicon/html5'
import IconCss from '~icons/devicon/css3'
import IconJson from '~icons/devicon/json'
import IconMarkdown from '~icons/devicon/markdown'
import IconImage from '~icons/lucide/image'
import IconReact from '~icons/devicon/react'
import IconSass from '~icons/devicon/sass'
import IconSvelte from '~icons/devicon/svelte'

const fileIcons: Record<string, Component> = {
  ts: IconTypeScript,
  mts: IconTypeScript,
  cts: IconTypeScript,
  js: IconJavaScript,
  mjs: IconJavaScript,
  cjs: IconJavaScript,
  tsx: IconReact,
  jsx: IconReact,
  vue: IconVue,
  svelte: IconSvelte,
  css: IconCss,
  scss: IconSass,
  sass: IconSass,
  json: IconJson,
  md: IconMarkdown,
  mdx: IconMarkdown,
  html: IconHtml,
  svg: IconImage,
  png: IconImage,
  jpg: IconImage,
  jpeg: IconImage,
  gif: IconImage,
  webp: IconImage,
}

export function getFileIconComponent(name: string) {
  const extension = name.split('.').pop()?.toLowerCase() ?? ''
  return Object.hasOwn(fileIcons, extension) ? fileIcons[extension] : IconFile
}
