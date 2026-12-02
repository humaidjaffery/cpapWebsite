import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WaitlistSignup } from './waitlist-signup';

@Component({
  selector: 'app-waitlist-page',
  imports: [RouterLink, WaitlistSignup],
  template: `
    <main>
      <a routerLink="/">← DreamSeal</a>
      <h1>Become a founding member</h1>
      <app-waitlist-signup [compact]="true" />
    </main>
  `,
  styles: `
    :host { display: grid; align-items: center; }
    main { width: min(100%, 540px); margin-inline: auto; padding: clamp(28px, 8vh, 80px) 24px; }
    a { color: var(--waitlist-muted); text-decoration: none; }
    a:hover { color: var(--waitlist-text); }
    a:focus-visible { outline: 2px solid var(--waitlist-accent); outline-offset: 4px; }
    h1 { margin-block: 20px 28px; font-size: clamp(34px, 6vw, 52px); line-height: 1.08; letter-spacing: -.04em; }
  `
})
export class WaitlistPage {}
