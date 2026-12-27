import { ViewportScroller } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';

import { routes } from './app.routes';
import { ContentScroller } from './presentation/content-scroller';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({
      anchorScrolling: 'enabled', scrollPositionRestoration: 'enabled',
    })),
    { provide: ViewportScroller, useClass: ContentScroller },
    provideHttpClient(),
    provideClientHydration(withEventReplay()),
  ]
};
