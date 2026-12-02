import { Component, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { addDoc, collection, Timestamp } from 'firebase/firestore';

import { waitlistDatabase } from '../waitlist-database';
import { createWaitlistRecord, storeSurveySession } from '../survey-session';

@Component({
  selector: 'app-waitlist-signup',
  imports: [FormsModule, RouterLink],
  templateUrl: './waitlist-signup.html',
  styleUrl: './waitlist-signup.css'
})
export class WaitlistSignup {
  @Input() compact = false;
  @Input() header = false;
  @Input() inlinePerks = false;
  @Input() showPerks = true;

  protected email = '';
  protected submitting = false;
  protected errorMessage = '';
  private readonly db = waitlistDatabase();

  constructor(private readonly router: Router) {}

  protected async submit(): Promise<void> {
    const email = this.email.trim();
    if (this.submitting) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      this.errorMessage = 'Please enter a valid email address.';
      return;
    }

    this.submitting = true;
    this.errorMessage = '';

    try {
      const document = await addDoc(collection(this.db, 'waitlist'),
        createWaitlistRecord(email, Timestamp.now(), navigator.userAgent));
      storeSurveySession(document.id);
      await this.router.navigate(['/survey']);
    } catch (error) {
      console.error('Error joining the waitlist:', error);
      this.errorMessage = 'We could not finish your signup. Please try again.';
      this.submitting = false;
    }
  }

}
