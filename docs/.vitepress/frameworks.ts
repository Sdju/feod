type BaseFramework = 'vue' | 'react' | 'angular' | 'svelte'
type RuntimeFramework = 'nuxt' | 'next' | 'sveltekit' | null
export type FrameworkId = BaseFramework | 'nuxt' | 'next' | 'sveltekit'

type FrameworkOption = {
  id: FrameworkId
  label: string
  base: BaseFramework
  runtime: RuntimeFramework
}

export const FRAMEWORKS: FrameworkOption[] = [
  { id: 'vue', label: 'Vue', base: 'vue', runtime: null },
  { id: 'react', label: 'React', base: 'react', runtime: null },
  { id: 'angular', label: 'Angular', base: 'angular', runtime: null },
  { id: 'svelte', label: 'Svelte', base: 'svelte', runtime: null },
  { id: 'nuxt', label: 'Nuxt', base: 'vue', runtime: 'nuxt' },
  { id: 'next', label: 'Next', base: 'react', runtime: 'next' },
  { id: 'sveltekit', label: 'SvelteKit', base: 'svelte', runtime: 'sveltekit' },
]
