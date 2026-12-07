import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Timestamp } from 'firebase/firestore';
import { Survey, SurveyAnswers, surveyUpdate } from './survey';
import { clearSurveySession, PRIVACY_POLICY_VERSION, storeSurveySession, SURVEY_DRAFT_KEY } from '../survey-session';

describe('Survey', () => {
  let fixture: ComponentFixture<Survey>;
  beforeEach(async () => {
    clearSurveySession();
    storeSurveySession('abcdefghijklmnopqrst');
    await TestBed.configureTestingModule({ imports: [Survey], providers: [provideRouter([])] }).compileComponents();
  });
  afterEach(() => { fixture?.destroy(); clearSurveySession(); });

  it('restores the current question and answers while ignoring unexpected draft fields', async () => {
    const session = JSON.parse(sessionStorage.getItem('_sdi')!);
    sessionStorage.setItem('_sdi', JSON.stringify({ ...session, privacyPolicyVersion: PRIVACY_POLICY_VERSION }));
    sessionStorage.setItem(SURVEY_DRAFT_KEY, JSON.stringify({
      documentId: 'abcdefghijklmnopqrst', step: 6,
      answers: { userName: 'Sam', userAge: '42', userCity: 'Phoenix', unexpected: 'ignore' }
    }));
    fixture = TestBed.createComponent(Survey);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('.question-panel.active h2').textContent).toContain('A little about you');
    expect(fixture.nativeElement.querySelector('.question-panel.active').querySelectorAll('input').length).toBe(3);
    expect(fixture.nativeElement.querySelector('input[name=userName]').value).toBe('Sam');
    expect(fixture.nativeElement.querySelectorAll('.question-panel.active').length).toBe(1);
  });

  it('advances immediately when Yes is selected', async () => {
    fixture = TestBed.createComponent(Survey);
    fixture.detectChanges();
    await fixture.whenStable();
    const yes = fixture.nativeElement.querySelector('.radio-option input');
    yes.click(); fixture.detectChanges(); await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('.question-panel.active h2').textContent).toContain('How long');
    fixture.nativeElement.querySelector('.back-button').click();
    fixture.detectChanges(); await fixture.whenStable();
    expect(yes.checked).toBeTrue();
    yes.click(); fixture.detectChanges(); await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('.question-panel.active h2').textContent).toContain('How long');
    expect(sessionStorage.getItem(SURVEY_DRAFT_KEY)).toBeNull();
  });

  it('advances from the satisfaction question and keeps the rating when going back', fakeAsync(() => {
    fixture = TestBed.createComponent(Survey);
    fixture.detectChanges();
    tick();
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    const submit = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
    for (let question = 1; question < 4; question++) {
      submit.click();
      fixture.detectChanges();
      tick(400);
      fixture.detectChanges();
    }

    const rating = form.querySelectorAll<HTMLInputElement>('input[name=satisfaction]')[6];
    rating.click();
    fixture.detectChanges();
    tick(400);
    fixture.detectChanges();
    expect(form.querySelector('.question-panel.active h2')?.textContent).toContain('Where would your ideal mask sit?');

    form.querySelector<HTMLButtonElement>('.back-button')!.click();
    fixture.detectChanges();
    tick(400);
    fixture.detectChanges();
    expect(rating.checked).toBeTrue();
    rating.click();
    fixture.detectChanges();
    expect(form.querySelector('.question-panel.active h2')?.textContent).toContain('Where would your ideal mask sit?');
    tick(400);
  }));

  it('requires inline consent and checks the session when submitting from the final question', fakeAsync(() => {
    fixture = TestBed.createComponent(Survey);
    fixture.detectChanges();
    tick();
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    const submit = form.querySelector<HTMLButtonElement>('button[type=submit]')!;

    const progress = form.querySelector('[role=progressbar]')!;
    const questionCount = Number(progress.getAttribute('aria-valuemax'));
    for (let question = 1; question < questionCount; question++) {
      expect(form.querySelector('input[type=checkbox]')).toBeNull();
      submit.click();
      fixture.detectChanges();
      tick(400);
      fixture.detectChanges();
    }

    expect(submit.textContent?.trim()).toBe('Submit answers');
    const checkboxes = form.querySelectorAll<HTMLInputElement>('input[type=checkbox]');
    const [checkbox] = checkboxes;
    expect(checkboxes.length).toBe(1);
    expect(checkbox.checked).toBeFalse();
    expect(checkbox.required).toBeTrue();
    const consent = form.querySelector('.survey-consent')!;
    expect(consent.textContent).toContain('consent to the use of my survey answers');
    expect(Array.from(consent.querySelectorAll('a'), link => link.getAttribute('href'))).toEqual([
      '/terms#survey-data', '/privacy#consumer-health-data'
    ]);
    expect(consent.textContent).not.toContain('Google Firebase');
    expect(fixture.nativeElement.querySelector('dialog')).toBeNull();

    clearSurveySession();
    submit.click();
    fixture.detectChanges();
    expect(checkbox.validity.valueMissing).toBeTrue();
    expect(form.querySelector('[role=alert]')).toBeNull();

    checkbox.click();
    fixture.detectChanges();
    submit.click();
    fixture.detectChanges();
    expect(form.querySelector('[role=alert]')?.textContent).toContain('signup session has expired');
  }));

  it('includes consent and completion timestamps with the nonempty known answers', () => {
    const answers: SurveyAnswers = {
      usedCpap: 'yes', cpapDuration: '', masksUsed: '  F20  ', satisfaction: '', improvements: '',
      userName: '', userAge: '', userCity: '', annualMaskCost: '', insuranceCoverage: '',
      maxOutOfPocket: '', hearAboutUs: 'reddit', otherSource: 'stale other source'
    };
    const time = Timestamp.fromMillis(10);
    expect(surveyUpdate(answers, time)).toEqual({
      usedCpap: 'yes', masksUsed: 'F20', hearAboutUs: 'reddit', surveyCompletedAt: time,
      healthDataConsentAt: time, privacyPolicyVersion: PRIVACY_POLICY_VERSION
    });
  });
});
