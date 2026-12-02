import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { loadAnalytics, readAnalyticsConsent } from './analytics-consent/analytics-consent';
import { MedicalDisclaimer } from './medical-disclaimer';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, MedicalDisclaimer],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('cpapWebsite');

  constructor() { loadAnalytics(location.pathname, readAnalyticsConsent()); }
}
