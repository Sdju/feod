import { ApplicationConfig, computed, inject } from '@angular/core'
import { provideRouter, withInMemoryScrolling } from '@angular/router'
import { BUYER_NAME } from '@/modules/Cart'
import { UserService } from '@/modules/User'
import { appRoutes } from './app.routes'

export const appConfig: ApplicationConfig = {
  providers: [
    {
      provide: BUYER_NAME,
      useFactory: () => {
        const user = inject(UserService)
        return computed(() => user.profile().name)
      },
    },
    provideRouter(appRoutes, withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })),
  ],
}
