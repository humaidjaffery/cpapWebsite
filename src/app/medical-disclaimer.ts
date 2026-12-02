import { Component } from '@angular/core';

@Component({
  selector: 'app-medical-disclaimer',
  template: '<p>DreamSeal’s mask is in development, not FDA cleared or approved, and not for sale.</p>',
  styles: ':host { display: block; margin-block: 16px; color: inherit; font: 13px/1.6 var(--font-family); }'
})
export class MedicalDisclaimer {}
