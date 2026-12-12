type BaseFramework = 'vue' | 'react' | 'angular' | 'svelte'
type RuntimeFramework = 'nuxt' | 'next' | 'sveltekit' | null
export type FrameworkId = BaseFramework | 'nuxt' | 'next' | 'sveltekit'

type FrameworkOption = {
  id: FrameworkId
  label: string
  base: BaseFramework
  coverage: 'primary' | 'partial' | 'preview'
  runtime: RuntimeFramework
}

export const FRAMEWORKS: FrameworkOption[] = [
  { id: 'vue', label: 'Vue', base: 'vue', coverage: 'primary', runtime: null },
  { id: 'react', label: 'React', base: 'react', coverage: 'preview', runtime: null },
  { id: 'angular', label: 'Angular', base: 'angular', coverage: 'preview', runtime: null },
  { id: 'svelte', label: 'Svelte', base: 'svelte', coverage: 'preview', runtime: null },
  { id: 'nuxt', label: 'Nuxt', base: 'vue', coverage: 'partial', runtime: 'nuxt' },
  { id: 'next', label: 'Next', base: 'react', coverage: 'preview', runtime: 'next' },
  { id: 'sveltekit', label: 'SvelteKit', base: 'svelte', coverage: 'preview', runtime: 'sveltekit' },
]
