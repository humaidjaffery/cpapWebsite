import { Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';
import { FitEditor } from './fit-editor';
import { FitPreference, isFitPreference } from './fit-preference';
import { WaitlistHandoff } from '../handoff/handoff.service';
import { waitlistDatabase } from '../waitlist-database';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { doc, Timestamp, updateDoc } from 'firebase/firestore';
import { clearSurveySession, PRIVACY_POLICY_VERSION, readSurveySession, SURVEY_DRAFT_KEY } from '../survey-session';

export interface SurveyTextAnswers {
  usedCpap: string; cpapDuration: string; masksUsed: string; satisfaction: string;
  improvements: string; userName: string; userAge: string; userCity: string;
  annualMaskCost: string; insuranceCoverage: string; maxOutOfPocket: string;
  hearAboutUs: string; otherSource: string;
}

export type SurveyAnswers = SurveyTextAnswers & { fitPreference?: FitPreference };

const LIMITS: Record<keyof SurveyTextAnswers, number> = {
  usedCpap: 20, cpapDuration: 80, masksUsed: 500, satisfaction: 20, improvements: 1200,
  userName: 80, userAge: 3, userCity: 120, annualMaskCost: 80, insuranceCoverage: 80,
  maxOutOfPocket: 80, hearAboutUs: 40, otherSource: 120
};

interface Question {
  field: keyof SurveyTextAnswers;
  fit?: boolean;
  title: string;
  type: 'choice' | 'text' | 'scale' | 'textarea' | 'personal' | 'source';
  placeholder?: string;
}

export function surveyUpdate(answers: SurveyAnswers, completedAt: Timestamp) {
  const values: Record<string, string | Timestamp | FitPreference> = {
    surveyCompletedAt: completedAt,
    healthDataConsentAt: completedAt,
    privacyPolicyVersion: PRIVACY_POLICY_VERSION
  };
  for (const field of Object.keys(LIMITS) as (keyof SurveyTextAnswers)[]) {
    const value = answers[field].trim();
    if (value && (field !== 'otherSource' || answers.hearAboutUs === 'other')) values[field] = value;
  }
  if (isFitPreference(answers.fitPreference)) values['fitPreference'] = answers.fitPreference;
  return values;
}

@Component({
  selector: 'app-survey', imports: [FormsModule, RouterLink, FitEditor], templateUrl: './survey.html',
  styleUrls: ['../thank-you/thank-you.css', './survey.css']
})
export class Survey implements OnDestroy {
  @ViewChild('surveyForm') private form?: ElementRef<HTMLFormElement>;
  @ViewChild('questionStage') private stage?: ElementRef<HTMLElement>;
  @ViewChild('healthConsent', { static: true }) private healthConsent!: ElementRef<HTMLDialogElement>;
  protected readonly questions: Question[] = [
    { field: 'usedCpap', type: 'choice', title: 'Are you currently using a CPAP mask?' },
    { field: 'cpapDuration', type: 'text', title: 'How long have you used CPAP for?', placeholder: 'e.g., 2 years, 6 months…' },
    { field: 'masksUsed', type: 'text', title: 'What mask(s) have you used and what has been your biggest pain point with them?', placeholder: 'List previous masks and what hasn’t worked…' },
    { field: 'satisfaction', type: 'scale', title: 'On a scale of 1–10, how satisfied are you with your current mask?' },
    { field: 'improvements', type: 'textarea', fit: true, title: 'Where would your ideal mask sit?' },
    { field: 'improvements', type: 'textarea', title: 'If you had full control in building your ideal CPAP mask, what would it look like?', placeholder: 'Fit, shape, material, new concepts… let your imagination run wild.' },
    { field: 'userName', type: 'personal', title: 'A little about you.' },
    { field: 'annualMaskCost', type: 'text', title: 'How much do you pay out of pocket for CPAP masks per year?', placeholder: 'e.g., $100, $500…' },
    { field: 'insuranceCoverage', type: 'text', title: 'How much of that does insurance cover?', placeholder: 'e.g., $100, 80%, none…' },
    { field: 'maxOutOfPocket', type: 'text', title: 'What is the maximum you would pay out of pocket for a custom-designed mask made for you?', placeholder: 'e.g., $100, $500, $1,000…' },
    { field: 'hearAboutUs', type: 'source', title: 'Where did you hear about us?' }
  ];
  protected readonly ratings = Array.from({ length: 10 }, (_, i) => String(i + 1));
  protected readonly sources = [
    { value: 'instagram', label: 'Instagram' }, { value: 'reddit', label: 'Reddit' },
    { value: 'google-search', label: 'Google Search' }, { value: 'word-of-mouth', label: 'Word of Mouth' },
    { value: 'other', label: 'Other' }
  ];
  protected readonly limits = LIMITS;
  protected answers: SurveyAnswers = {
    usedCpap: '', cpapDuration: '', masksUsed: '', satisfaction: '', improvements: '',
    userName: '', userAge: '', userCity: '', annualMaskCost: '', insuranceCoverage: '',
    maxOutOfPocket: '', hearAboutUs: '', otherSource: ''
  };
  protected step = 0;
  protected transitioning = false;
  protected previousStep?: number;
  protected submitting = false;
  protected privacyAccepted = false;
  protected errorMessage = '';
  protected draftWarning = '';
  protected readonly hasSession: boolean;
  private readonly session = readSurveySession();
  private readonly db = waitlistDatabase();
  private transitionTimer?: ReturnType<typeof setTimeout>;
  private wheelAt = -Infinity;
  private wheelDistance = 0;
  private wheelMoved = false;
  private touch?: { x: number; y: number; atTop: boolean; atBottom: boolean };

  constructor(private readonly router: Router, private readonly handoff: WaitlistHandoff) {
    this.hasSession = Boolean(this.session);
    this.restoreDraft();
  }

  protected changed(): void {
    this.errorMessage = '';
    this.saveDraft();
  }

  protected answerCpap(value: string): void {
    this.answers.usedCpap = value;
    this.changed();
    if (value === 'yes') this.move(1);
  }

  protected repeatCpap(value: string): void {
    if (value === 'yes' && this.answers.usedCpap === value) this.move(1);
  }

  protected answerRating(value: string): void {
    if (this.transitioning) return;
    this.answers.satisfaction = value;
    this.changed();
    this.move(1);
  }

  protected scrollQuestions(event: WheelEvent): void {
    const stage = this.stage?.nativeElement;
    if (!stage || event.ctrlKey || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    const now = performance.now();
    if (now - this.wheelAt > 180) {
      this.wheelDistance = 0;
      this.wheelMoved = false;
    }
    this.wheelAt = now;
    const target = event.target as HTMLElement;
    const direction = Math.sign(event.deltaY);
    if (this.canScroll(target, direction)) {
      this.wheelMoved = true;
      return;
    }
    if (this.canScroll(stage, direction)) {
      this.wheelMoved = true;
      if (!stage.contains(target)) {
        if (event.cancelable) event.preventDefault();
        stage.scrollTop += this.wheelPixels(event);
      }
      return;
    }
    if (event.cancelable) event.preventDefault();
    if (this.transitioning || this.wheelMoved) return;
    this.wheelDistance += this.wheelPixels(event);
    if (Math.abs(this.wheelDistance) >= 32) {
      this.wheelMoved = true;
      this.move(Math.sign(this.wheelDistance));
    }
  }

  private wheelPixels(event: WheelEvent): number {
    return event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1);
  }

  protected startSwipe(event: TouchEvent): void {
    this.touch = undefined;
    const stage = this.stage?.nativeElement;
    if (!stage || event.touches.length !== 1 ||
        (event.target as Element).closest('button, a, input, select, textarea, label, canvas')) return;
    const { clientX: x, clientY: y } = event.touches[0];
    this.touch = { x, y, atTop: !this.canScroll(stage, -1), atBottom: !this.canScroll(stage, 1) };
  }

  protected finishSwipe(event: TouchEvent): void {
    const start = this.touch;
    this.touch = undefined;
    if (!start || event.touches.length || !event.changedTouches.length) return;
    const { clientX, clientY } = event.changedTouches[0];
    const delta = start.y - clientY;
    if (Math.abs(delta) < 48 || Math.abs(delta) < Math.abs(clientX - start.x) * 1.4) return;
    if (delta > 0 ? start.atBottom : start.atTop) this.move(Math.sign(delta));
  }

  private canScroll(element: HTMLElement, direction: number): boolean {
    if (element !== this.stage?.nativeElement && element.tagName !== 'TEXTAREA') return false;
    return direction < 0 ? element.scrollTop > 1 : element.scrollTop + element.clientHeight < element.scrollHeight - 1;
  }

  protected move(direction: number): void {
    if (this.transitioning || this.submitting) return;
    if (direction > 0 && !this.form?.nativeElement.reportValidity()) return;
    const next = this.step + direction;
    if (next < 0 || next >= this.questions.length) return;
    (document.activeElement as HTMLElement | null)?.blur();
    this.previousStep = this.step;
    this.step = next;
    const stage = this.stage?.nativeElement;
    if (stage) stage.scrollTop = 0;
    this.errorMessage = '';
    this.saveDraft();
    this.transitioning = true;
    this.transitionTimer = setTimeout(() => {
      this.transitioning = false;
      this.previousStep = undefined;
      this.form?.nativeElement.querySelector<HTMLElement>('.question-panel.active h2')?.focus({ preventScroll: true });
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 350);
  }

  protected continue(): void {
    if (this.submitting || this.transitioning) return;
    if (this.step < this.questions.length - 1) { this.move(1); return; }
    if (!this.form?.nativeElement.reportValidity()) return;
    const dialog = this.healthConsent.nativeElement;
    if (this.submissionDocumentId() && this.privacyAccepted && !dialog.open) dialog.showModal();
  }

  private submissionDocumentId(): string | undefined {
    const documentId = this.session?.documentId;
    if (!documentId || readSurveySession()?.documentId !== documentId) {
      this.errorMessage = 'Your signup session has expired. Join the founding program again to send your answers.';
      return;
    }
    return documentId;
  }

  protected async submitWithConsent(): Promise<void> {
    const dialog = this.healthConsent.nativeElement;
    if (!dialog.open || this.submitting) return;
    dialog.close();
    const documentId = this.submissionDocumentId();
    if (!documentId) return;
    this.submitting = true;
    this.errorMessage = '';
    try {
      await updateDoc(doc(this.db, 'waitlist', documentId), surveyUpdate(this.answers, Timestamp.now()));
    } catch {
      this.errorMessage = 'We could not save your answers. They’re still here—please check your connection and try again.';
      this.submitting = false;
      return;
    }
    this.handoff.prepare(documentId);
    try { clearSurveySession(); } catch { /* Saving succeeded even if browser storage is unavailable. */ }
    await this.router.navigate(['/thank-you']);
  }

  private saveDraft(): void {
    if (!this.session?.hasPriorConsent) return;
    try {
      sessionStorage.setItem(SURVEY_DRAFT_KEY, JSON.stringify({
        documentId: this.session.documentId, step: this.step, answers: this.answers
      }));
    } catch {
      this.draftWarning = 'Your browser cannot keep a draft. Please leave this tab open until you finish.';
    }
  }

  private restoreDraft(): void {
    if (!this.session?.hasPriorConsent) return;
    try {
      const draft = JSON.parse(sessionStorage.getItem(SURVEY_DRAFT_KEY) || 'null');
      if (!draft || draft.documentId !== this.session.documentId) return;
      if (Number.isInteger(draft.step) && draft.step >= 0 && draft.step < this.questions.length) this.step = draft.step;
      if (isFitPreference(draft.answers?.fitPreference)) this.answers.fitPreference = draft.answers.fitPreference;
      for (const field of Object.keys(LIMITS) as (keyof SurveyTextAnswers)[]) {
        const value = draft.answers?.[field];
        if (typeof value === 'string' && value.length <= LIMITS[field]) this.answers[field] = value;
      }
    } catch {
      this.draftWarning = 'Your saved draft could not be restored. You can continue here.';
    }
  }

  ngOnDestroy(): void { clearTimeout(this.transitionTimer); }
}
