import { Timestamp } from 'firebase/firestore';
import {
  clearSurveySession, createWaitlistRecord, readSurveySession, storeSurveySession, SURVEY_DRAFT_KEY,
  PRIVACY_POLICY_VERSION
} from './survey-session';

describe('Founding signup session', () => {
  const id = 'abcdefghijklmnopqrst';
  afterEach(() => clearSurveySession());

  it('creates an email signup before survey consent', () => {
    const time = Timestamp.fromMillis(1234);
    expect(createWaitlistRecord('  PERSON@example.com  ', time, 'test')).toEqual({
      emailOrPhone: 'PERSON@example.com', emailStatus: 'pending', emailAttemptCount: 0,
      timestamp: time, userAgent: 'test'
    });
  });

  it('keeps the signup pointer available for refresh, and clears it only explicitly', () => {
    storeSurveySession(id);
    expect(readSurveySession()).toEqual({ documentId: id, hasPriorConsent: false });
    expect(readSurveySession()).toEqual({ documentId: id, hasPriorConsent: false });
    sessionStorage.setItem(SURVEY_DRAFT_KEY, '{}');
    clearSurveySession();
    expect(readSurveySession()).toBeNull();
    expect(sessionStorage.getItem(SURVEY_DRAFT_KEY)).toBeNull();
  });

  it('rejects corrupt and expired pointers', () => {
    storeSurveySession(id);
    const data = JSON.parse(sessionStorage.getItem('_sdi')!);
    sessionStorage.setItem('_sdi', JSON.stringify({ ...data, checksum: 'changed' }));
    expect(readSurveySession()).toBeNull();
    sessionStorage.setItem('_sdi', JSON.stringify({ ...data, expiry: Date.now() - 1 }));
    expect(readSurveySession()).toBeNull();
  });

  it('restores signup sessions from the previous release without granting prior consent', () => {
    storeSurveySession(id);
    const data = JSON.parse(sessionStorage.getItem('_sdi')!);
    delete data.privacyPolicyVersion;
    sessionStorage.setItem('_sdi', JSON.stringify(data));
    expect(readSurveySession()).toEqual({ documentId: id, hasPriorConsent: false });
  });

  it('restores current consent and rejects unknown policy versions', () => {
    storeSurveySession(id);
    const data = JSON.parse(sessionStorage.getItem('_sdi')!);
    sessionStorage.setItem('_sdi', JSON.stringify({ ...data, privacyPolicyVersion: PRIVACY_POLICY_VERSION }));
    expect(readSurveySession()).toEqual({ documentId: id, hasPriorConsent: true });
    sessionStorage.setItem('_sdi', JSON.stringify({ ...data, privacyPolicyVersion: 'unknown' }));
    expect(readSurveySession()).toBeNull();
  });
});
