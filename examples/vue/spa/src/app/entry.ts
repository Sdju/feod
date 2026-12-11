import './styles/main.css'

import { computed, createApp } from 'vue'
import { createPinia } from 'pinia'

import { buyerKey } from '@/modules/Cart'
import { useUserStore } from '@/modules/User'
import App from './App.vue'
import router from './router'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
const user = useUserStore(pinia)
app.provide(buyerKey, computed(() => user.user.name))
app.use(router)

app.mount('#app')
