import { computed, onMounted, ref, watch } from 'vue'
import { inBrowser } from 'vitepress'
import { FRAMEWORKS, type FrameworkId } from '../../frameworks'

const STORAGE_KEY = 'feod-framework'
const DEFAULT_FRAMEWORK: FrameworkId = 'vue'

const FRAMEWORK_IDS = new Set(FRAMEWORKS.map((option) => option.id))
const framework = ref<FrameworkId>(DEFAULT_FRAMEWORK)
const isReady = ref(false)
let watcherStarted = false

const normalizeFramework = (value?: string | null): FrameworkId => {
  if (!value) return DEFAULT_FRAMEWORK
  return FRAMEWORK_IDS.has(value as FrameworkId) ? (value as FrameworkId) : DEFAULT_FRAMEWORK
}

const applyFramework = (value: FrameworkId) => {
  if (!inBrowser) return
  const option = FRAMEWORKS.find((item) => item.id === value) || FRAMEWORKS[0]
  document.documentElement.dataset.framework = option.base
  if (option.runtime) {
    document.documentElement.dataset.runtime = option.runtime
  } else {
    document.documentElement.removeAttribute('data-runtime')
  }
  localStorage.setItem(STORAGE_KEY, value)
}

const initFramework = () => {
  if (!inBrowser || watcherStarted) return
  watcherStarted = true
  framework.value = normalizeFramework(localStorage.getItem(STORAGE_KEY))
  watch(
    framework,
    (value) => {
      applyFramework(value)
      isReady.value = true
    },
    { immediate: true }
  )
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      framework.value = normalizeFramework(event.newValue)
    }
  })
}

export const useFramework = () => {
  onMounted(initFramework)

  const selected = computed(() => {
    return FRAMEWORKS.find((option) => option.id === framework.value) ?? FRAMEWORKS[0]
  })

  const label = computed(() => selected.value.label)
  const base = computed(() => selected.value.base)
  const runtime = computed(() => selected.value.runtime)

  const setFramework = (value: FrameworkId) => {
    framework.value = normalizeFramework(value)
  }

  return {
    selected,
    framework,
    frameworks: FRAMEWORKS,
    base,
    runtime,
    label,
    isReady,
    setFramework,
  }
}
