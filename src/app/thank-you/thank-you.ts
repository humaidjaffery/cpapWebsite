import { Component } from '@angular/core';

@Component({
  selector: 'app-thank-you',
  templateUrl: './thank-you.html',
  styles: `
    main { width: min(100%, 64rem); margin-inline: auto; padding-block: clamp(2rem, 6vw, 4rem) 2rem; }
    h1, p { margin-inline: auto; padding-inline: 16px; text-align: center; }
    h1 { max-width: 24ch; margin-bottom: 16px; font-size: clamp(2rem, 5vw, 3rem); line-height: 1.15; }
    @media (forced-colors: none) {
      h1 { background: linear-gradient(120deg, var(--waitlist-accent), var(--waitlist-gold)); background-clip: text; color: transparent; }
    }
    p { max-width: 58ch; margin-bottom: 24px; font-size: clamp(1rem, 2.5vw, 1.25rem); line-height: 1.5; }
    iframe { display: block; width: 100%; height: 700px; border: 0; }
  `
})
export class ThankYou {}
