import { Routes } from '@angular/router';
import { resolveCollection, resolveFeed, resolveProfile, resolveReposts, resolveWork } from './post/application/public-works';
import { PublicError } from './presentation/pages/reading/public-error';
import { guardUnsavedWork } from './presentation/guards/unsaved-work';
import { requireModerator, requireSession } from './user/application/session';

export const routes: Routes = [
  { path: '', pathMatch: 'full', title: 'WriteSphere', resolve: { feed: resolveFeed },
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
    loadComponent: () => import('./presentation/pages/reading/feed-page').then((m) => m.FeedPage) },
  { path: 'obras/:id', resolve: { result: resolveWork },
    loadComponent: () => import('./presentation/pages/reading/work-page').then((m) => m.WorkPageComponent) },
  { path: 'autores/:id', title: 'Perfil de autor · WriteSphere', resolve: { profile: resolveProfile, reposts: resolveReposts },
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
    loadComponent: () => import('./presentation/pages/reading/profile-page').then((m) => m.ProfilePage) },
  { path: 'colecciones/:id', title: 'Colección · WriteSphere', resolve: { collection: resolveCollection },
    loadComponent: () => import('./presentation/pages/bookshelf/collection-page').then((m) => m.CollectionPage) },
  { path: 'estanteria/colecciones', title: 'Mis colecciones · WriteSphere', canActivate: [requireSession],
    loadComponent: () => import('./presentation/pages/bookshelf/collections-page').then((m) => m.CollectionsPage) },
  { path: 'estanteria/siguiendo', title: 'Siguiendo · WriteSphere', canActivate: [requireSession],
    loadComponent: () => import('./presentation/pages/bookshelf/following-page').then((m) => m.FollowingPage) },
  { path: 'estanteria/avisos', title: 'Avisos · WriteSphere', canActivate: [requireSession],
    loadComponent: () => import('./presentation/pages/bookshelf/notifications-page').then((m) => m.NotificationsPage) },
  { path: 'estanteria/me-gusta', title: 'Me gusta · WriteSphere', canActivate: [requireSession],
    loadComponent: () => import('./presentation/pages/bookshelf/likes-page').then((m) => m.LikesPage) },
  { path: 'estanteria/compartidas', title: 'Compartidas · WriteSphere', canActivate: [requireSession],
    loadComponent: () => import('./presentation/pages/bookshelf/reposts-page').then((m) => m.RepostsPage) },
  { path: 'estanteria', title: 'Mi estantería · WriteSphere', canActivate: [requireSession],
    loadComponent: () => import('./presentation/pages/bookshelf/bookshelf-page').then((m) => m.BookshelfPage) },
  { path: 'moderacion', title: 'Moderación · WriteSphere', canActivate: [requireModerator],
    loadComponent: () => import('./presentation/pages/moderation/moderation-page').then((m) => m.ModerationPage) },
  { path: 'entrar', title: 'Iniciar sesión · WriteSphere',
    loadComponent: () => import('./presentation/pages/auth/account-page').then((m) => m.AccountPage) },
  { path: 'cuenta/passkeys', title: 'Passkeys · WriteSphere', canActivate: [requireSession],
    loadComponent: () => import('./presentation/pages/auth/passkey-page').then((m) => m.PasskeyPage) },
  { path: 'registro', title: 'Crear cuenta · WriteSphere', data: { registering: true },
    loadComponent: () => import('./presentation/pages/auth/account-page').then((m) => m.AccountPage) },
  { path: 'escribir', pathMatch: 'full', title: 'Mis obras · WriteSphere', canActivate: [requireSession],
    loadComponent: () => import('./presentation/pages/editor/studio-page').then((m) => m.StudioPage) },
  { path: 'escribir/:id', title: 'Editor · WriteSphere', canActivate: [requireSession], canDeactivate: [guardUnsavedWork],
    loadComponent: () => import('./presentation/pages/editor/editor-page').then((m) => m.EditorPage) },
  { path: '**', component: PublicError },
];
