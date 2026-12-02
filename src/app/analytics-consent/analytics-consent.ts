import { Component } from '@angular/core';

export const ANALYTICS_CONSENT_KEY = 'dreamseal-analytics-consent';
const GOOGLE_ID = 'G-F62PTFES61';
type Choice = 'accepted' | 'rejected';
type AnalyticsWindow = Window & {
  dataLayer?: IArguments[];
  _uxa?: unknown[][];
  gtag?: (...args: unknown[]) => void;
  'ga-disable-G-F62PTFES61'?: boolean;
};

export function readAnalyticsConsent(): Choice | null {
  try {
    const choice = localStorage.getItem(ANALYTICS_CONSENT_KEY);
    return choice === 'accepted' || choice === 'rejected' ? choice : null;
  } catch { return null; }
}

export function isAnalyticsPage(path: string): boolean {
  return ['/', '/privacy', '/terms', '/health-data-privacy'].includes(path.split(/[?#]/)[0]);
}

export function loadAnalytics(path: string, choice: Choice | null): void {
  if (choice !== 'accepted' || !isAnalyticsPage(path) || document.querySelector('script[data-analytics]')) return;
  const analytics = window as AnalyticsWindow;
  analytics._uxa = [['setQuery', ''], ['setPIISelectors', { PIISelectors: ['app-waitlist-signup'] }]];
  analytics.dataLayer = [];
  analytics.gtag = function (..._args: unknown[]) { analytics.dataLayer!.push(arguments); };
  analytics.gtag('consent', 'default', {
    analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'
  });
  analytics.gtag('consent', 'update', { analytics_storage: 'granted' });
  analytics.gtag('js', new Date());
  analytics.gtag('config', GOOGLE_ID, {
    page_location: location.origin + path.split(/[?#]/)[0], page_referrer: '',
    allow_google_signals: false, allow_ad_personalization_signals: false
  });
  for (const src of [
    'https://t.contentsquare.net/uxa/4469fe2aba4db.js',
    `https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ID}`
  ]) {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.dataset['analytics'] = '';
    document.head.appendChild(script);
  }
}

@Component({
  selector: 'app-analytics-consent',
  templateUrl: './analytics-consent.html',
  styleUrl: './analytics-consent.css'
})
export class AnalyticsConsent {
  protected readonly accepted = readAnalyticsConsent() === 'accepted';
  protected error = '';

  protected choose(choice: Choice): void {
    const analytics = window as AnalyticsWindow;
    if (choice === 'rejected') {
      analytics['ga-disable-G-F62PTFES61'] = true;
      analytics._uxa?.push(['optout']);
    }
    try { localStorage.setItem(ANALYTICS_CONSENT_KEY, choice); }
    catch {
      this.error = 'Your browser could not save this choice. Please allow site storage and try again.';
      return;
    }
    // Reload also removes already-running analytics when consent is withdrawn.
    location.reload();
  }
}
