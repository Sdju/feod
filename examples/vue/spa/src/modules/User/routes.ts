import type { RouteRecordRaw } from 'vue-router'

export const profileRoute: RouteRecordRaw = {
  path: '/profile',
  name: 'profile',
  component: () => import('./pages/ProfilePage.vue'),
  meta: { title: 'Профиль' }
}
