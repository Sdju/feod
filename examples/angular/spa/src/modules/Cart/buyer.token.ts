import { InjectionToken, type Signal } from '@angular/core'

export const BUYER_NAME = new InjectionToken<Signal<string>>('Buyer name')
