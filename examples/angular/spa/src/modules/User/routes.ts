import type { Route } from '@angular/router'

export const profileRoute: Route = {
  path: 'profile',
  title: 'Профиль - FEOD Shop',
  loadComponent: () => import('./pages/profile.page').then(page => page.ProfilePageComponent),
}
