import { CanActivateFn, Routes } from '@angular/router';
import { Hero } from './hero/hero';
import { Survey } from './survey/survey';
import { ThankYou } from './thank-you/thank-you';
import { Handoff } from './handoff/handoff';
import { Legal } from './legal/legal';
import { WaitlistPage } from './waitlist-signup/waitlist-page';

const enterUntrackedPage: CanActivateFn = (_route, state) => {
  if (!document.querySelector('script[data-analytics]')) return true;
  // A fresh document keeps already-loaded analytics out of health-data pages.
  window.location.assign(state.url);
  return false;
};

const CPAP_LIBRARY_ORIGIN = 'https://thecpaplibrary.com';

export function standaloneLibraryUrl(legacyUrl: string): string {
  const url = new URL(legacyUrl, CPAP_LIBRARY_ORIGIN);
  const standalonePath =
    url.pathname === '/guide'
      ? '/'
      : url.pathname.replace(/^\/(?:library|cpaplibrary|cpapworld)(?=\/|$)/, '') || '/';

  return `${CPAP_LIBRARY_ORIGIN}${standalonePath}${url.search}${url.hash}`;
}

const redirectToStandaloneLibrary: CanActivateFn = (_route, state) => {
  window.location.replace(standaloneLibraryUrl(state.url));
  return false;
};

export const routes: Routes = [
  { path: '', component: Hero, title: 'DreamSeal | Custom-fit CPAP masks' },
  { path: 'waitlist', component: WaitlistPage, title: 'Join the Waitlist | DreamSeal' },
  { path: 'survey', component: Survey, canActivate: [enterUntrackedPage], title: 'Your fit preferences | DreamSeal' },
  { path: 'thank-you', component: ThankYou, canActivate: [enterUntrackedPage], title: 'Book your founding member meeting | DreamSeal' },
  { path: 'continue-in-app', component: Handoff, canActivate: [enterUntrackedPage], title: 'Continue in DreamSeal' },
  { path: 'privacy', component: Legal, data: { document: 'privacy' }, title: 'Privacy Policy | DreamSeal' },
  { path: 'health-data-privacy', component: Legal, data: { document: 'health' }, title: 'Consumer Health Data Privacy Policy | DreamSeal' },
  { path: 'terms', component: Legal, data: { document: 'terms' }, title: 'Terms of Use | DreamSeal' },
  { path: 'guide', component: Hero, canActivate: [redirectToStandaloneLibrary] },
  { path: 'library', component: Hero, canActivate: [redirectToStandaloneLibrary] },
  { path: 'library/retailers', component: Hero, canActivate: [redirectToStandaloneLibrary] },
  { path: 'library/masks/:maskSlug', component: Hero, canActivate: [redirectToStandaloneLibrary] },
  { path: 'compare', component: Hero, canActivate: [redirectToStandaloneLibrary] },
  { path: 'cpaplibrary', component: Hero, canActivate: [redirectToStandaloneLibrary] },
  { path: 'cpaplibrary/retailers', component: Hero, canActivate: [redirectToStandaloneLibrary] },
  { path: 'cpaplibrary/masks/:maskSlug', component: Hero, canActivate: [redirectToStandaloneLibrary] },
  { path: 'cpapworld', component: Hero, canActivate: [redirectToStandaloneLibrary] },
  { path: 'cpapworld/retailers', component: Hero, canActivate: [redirectToStandaloneLibrary] },
  { path: 'cpapworld/masks/:maskSlug', component: Hero, canActivate: [redirectToStandaloneLibrary] },
  { path: '**', redirectTo: '' }
];
