/**
 * plugins/index.ts
 *
 * Automatically included in `./src/main.ts`
 */

// Plugins
import vuetify from './vuetify'
import pinia from '../stores'
import router from '../router'

// Types
import type { App } from 'vue'

export function registerPlugins (app: App) {
  // Register a global custom directive called `v-blur` that prevents focus
  app.directive('blur', (el, binding) => {
    // this will be called for both `mounted` and `updated`
    el.onfocus = (ev:any) => ev.target.blur()
  })
  app
    .use(vuetify)
    .use(router)
    .use(pinia)
}
