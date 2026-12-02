import { Timestamp } from 'firebase/firestore';

const SESSION_KEY = '_sdi';
export const SURVEY_DRAFT_KEY = 'dreamseal-survey-draft';
export const PRIVACY_POLICY_VERSION = '2026-11-20';

interface SurveySession {
  documentId: string;
  hasPriorConsent: boolean;
}

function checksum(value: string): string {
  let hash = 0;
  for (const character of value) hash = ((hash << 5) - hash + character.charCodeAt(0)) | 0;
  return Math.abs(hash).toString(36);
}

export function createWaitlistRecord(email: string, timestamp: Timestamp, userAgent: string) {
  return {
    emailOrPhone: email.trim(), emailStatus: 'pending', emailAttemptCount: 0, timestamp, userAgent
  };
}

export function storeSurveySession(id: string): void {
  if (!/^[a-zA-Z0-9]{20}$/.test(id)) throw new Error('Invalid signup reference.');
  const timestamp = Date.now();
  sessionStorage.removeItem(SURVEY_DRAFT_KEY);
  sessionStorage.setItem(SESSION_KEY, JSON.stringify({
    id: btoa(`${id}_${timestamp.toString().slice(-6)}`), timestamp, privacyPolicyVersion: null,
    expiry: timestamp + 60 * 60 * 1000, checksum: checksum(id)
  }));
}

export function readSurveySession(): SurveySession | null {
  try {
    const data = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
    const policyVersion = data?.privacyPolicyVersion ?? null;
    if (!data || (policyVersion !== null && policyVersion !== PRIVACY_POLICY_VERSION) ||
        typeof data.id !== 'string' || typeof data.timestamp !== 'number' ||
        typeof data.expiry !== 'number' || data.timestamp <= 0 || data.expiry <= data.timestamp ||
        Date.now() > data.expiry) return null;
    const id = atob(data.id).split('_')[0];
    if (!/^[a-zA-Z0-9]{20}$/.test(id) || data.checksum !== checksum(id)) return null;
    return { documentId: id, hasPriorConsent: policyVersion === PRIVACY_POLICY_VERSION };
  } catch {
    return null;
  }
}

export function clearSurveySession(): void {
  sessionStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SURVEY_DRAFT_KEY);
}
