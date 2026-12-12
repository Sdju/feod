<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { useFramework } from '../composables/framework'
import IconVue from '~icons/devicon/vuejs'
import IconReact from '~icons/devicon/react'
import IconNuxt from '~icons/devicon/nuxt'
import IconNext from '~icons/devicon/nextjs'
import IconAngular from '~icons/devicon/angular'
import IconSvelte from '~icons/devicon/svelte'
import IconChevronDown from '~icons/lucide/chevron-down'

const { frameworks, framework, label, setFramework } = useFramework()
const isOpen = ref(false)
const root = ref<HTMLElement | null>(null)

const toggleMenu = () => {
  isOpen.value = !isOpen.value
}

const closeMenu = () => {
  isOpen.value = false
}

const handleSelect = (id: typeof framework.value) => {
  setFramework(id)
  closeMenu()
}

const iconMap = {
  vue: IconVue,
  react: IconReact,
  nuxt: IconNuxt,
  next: IconNext,
  angular: IconAngular,
  svelte: IconSvelte,
  sveltekit: IconSvelte,
} as const

const getIcon = (id: typeof framework.value) => {
  return iconMap[id] || IconVue
}

const handleClickOutside = (event: MouseEvent) => {
  if (!root.value) return
  if (!root.value.contains(event.target as Node)) {
    closeMenu()
  }
}

onMounted(() => {
  document.addEventListener('click', handleClickOutside)
})

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutside)
})
</script>

<template>
  <div class="framework-switcher" ref="root" @keydown.esc="closeMenu">
    <button
      class="framework-switcher__button"
      :data-open="isOpen ? 'true' : 'false'"
      type="button"
      :aria-expanded="isOpen ? 'true' : 'false'"
      aria-haspopup="listbox"
      :title="label"
      :aria-label="`Фреймворк: ${label}`"
      @click="toggleMenu"
    >
      <span class="framework-switcher__icon framework-switcher__icon--current">
        <component :is="getIcon(framework)" />
      </span>
      <span class="framework-switcher__chevron">
        <IconChevronDown />
      </span>
    </button>
    <div
      v-show="isOpen"
      class="framework-switcher__menu"
      role="listbox"
      aria-label="Примеры в документации"
    >
      <button
        v-for="option in frameworks"
        :key="option.id"
        class="framework-switcher__item"
        type="button"
        role="option"
        :aria-selected="framework === option.id"
        :data-active="framework === option.id"
        @click="handleSelect(option.id)"
      >
        <span class="framework-switcher__icon">
          <component :is="getIcon(option.id)" />
        </span>
        <span class="framework-switcher__label-text">{{ option.label }}</span>
      </button>
    </div>
  </div>
</template>
