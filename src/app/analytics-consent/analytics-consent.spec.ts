import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideRouter } from '@angular/router';
import { routes } from '../app.routes';
import { ANALYTICS_CONSENT_KEY, isAnalyticsPage, loadAnalytics, readAnalyticsConsent } from './analytics-consent';

describe('Analytics consent boundary', () => {
  afterEach(() => localStorage.removeItem(ANALYTICS_CONSENT_KEY));

  it('shows analytics controls in the Privacy Policy', async () => {
    localStorage.removeItem(ANALYTICS_CONSENT_KEY);
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const harness = await RouterTestingHarness.create('/privacy');
    const controls = harness.routeNativeElement?.querySelector('app-analytics-consent');
    expect(controls?.textContent).toContain('Analytics are off.');
    expect(controls?.querySelectorAll('button').length).toBe(2);
    await harness.navigateByUrl('/terms');
    expect(harness.routeNativeElement?.querySelector('app-analytics-consent')).toBeNull();
  });

  it('blocks scripts without acceptance and on health-data pages even after acceptance', () => {
    const append = spyOn(document.head, 'appendChild');
    loadAnalytics('/', null);
    loadAnalytics('/', 'rejected');
    loadAnalytics('/survey', 'accepted');
    loadAnalytics('/thank-you', 'accepted');
    loadAnalytics('/survey?source=test', 'accepted');
    expect(append).not.toHaveBeenCalled();
  });

  it('loads both existing providers only after acceptance on a public page', () => {
    const scripts: HTMLScriptElement[] = [];
    spyOn(document.head, 'appendChild').and.callFake(<T extends Node>(node: T): T => {
      if (node instanceof HTMLScriptElement) scripts.push(node);
      return node;
    });
    loadAnalytics('/', 'accepted');
    expect(scripts.length).toBe(2);
    expect(scripts[0].src).toContain('t.contentsquare.net/uxa/4469fe2aba4db.js');
    expect(scripts[1].src).toContain('G-F62PTFES61');
  });

  it('fails closed for missing, invalid or inaccessible preferences', () => {
    localStorage.removeItem(ANALYTICS_CONSENT_KEY);
    expect(readAnalyticsConsent()).toBeNull();
    localStorage.setItem(ANALYTICS_CONSENT_KEY, 'true');
    expect(readAnalyticsConsent()).toBeNull();
    localStorage.setItem(ANALYTICS_CONSENT_KEY, 'accepted');
    expect(readAnalyticsConsent()).toBe('accepted');
    spyOn(Storage.prototype, 'getItem').and.throwError('blocked');
    expect(readAnalyticsConsent()).toBeNull();
  });

  it('allows only known public pages', () => {
    expect(isAnalyticsPage('/privacy')).toBeTrue();
    expect(isAnalyticsPage('/terms')).toBeTrue();
    expect(isAnalyticsPage('/health-data-privacy')).toBeTrue();
    expect(isAnalyticsPage('/unknown')).toBeFalse();
  });
});
