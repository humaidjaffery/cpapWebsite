import { NgTemplateOutlet } from '@angular/common';
import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AnalyticsConsent } from '../analytics-consent/analytics-consent';

@Component({
  selector: 'app-legal',
  imports: [AnalyticsConsent, NgTemplateOutlet],
  templateUrl: './legal.html',
  styleUrl: './legal.css'
})
export class Legal {
  protected readonly kind = inject(ActivatedRoute).snapshot.data['document'];
}
