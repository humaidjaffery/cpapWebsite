import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../app.routes';

describe('ThankYou', () => {
  it('opens founding-member booking on the post-survey route', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const harness = await RouterTestingHarness.create('/thank-you');
    const page = harness.routeNativeElement!;
    const calendar = page.querySelector('iframe')!;

    expect(page.querySelector('h1')?.textContent).toBe('Thank you for helping shape DreamSeal.');
    expect(page.querySelector('p')?.textContent).toBe(
      'As a founding member, we would love to walk through exactly what we can do to create your custom mask. Please book a meeting time below!'
    );
    expect(calendar.src).toBe(
      'https://calendly.com/humaidjaffery/dreamseal-founding-member-meeting?hide_event_type_details=1&hide_gdpr_banner=1&embed_type=Inline'
    );
    expect(calendar.referrerPolicy).toBe('no-referrer');
  });
});
