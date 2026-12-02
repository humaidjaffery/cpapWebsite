import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { WaitlistSignup } from './waitlist-signup';

describe('Waitlist signup', () => {
  it('shows an email-only form with signup field masking', async () => {
    await TestBed.configureTestingModule({ imports: [WaitlistSignup], providers: [provideRouter([])] }).compileComponents();
    const fixture = TestBed.createComponent(WaitlistSignup);
    fixture.detectChanges();
    await fixture.whenStable();
    const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
    expect(form.querySelector('input[type=checkbox]')).toBeNull();
    expect(form.querySelector<HTMLInputElement>('input[type=email]')?.required).toBeTrue();
    expect(form.hasAttribute('data-cs-mask')).toBeTrue();
    fixture.destroy();
  });
});
