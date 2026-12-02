import { Injectable } from '@angular/core';
import { getAuth } from 'firebase/auth';
import { environment } from '../../environments/environment';

export const HANDOFF_TOKEN = /^[A-Za-z0-9_-]{43}$/;
export interface HandoffTicket { token: string; expiresAt: string; }

export function readHandoffToken(fragment: string): string | null {
  const params = new URLSearchParams(fragment.replace(/^#/, ''));
  const token = params.get('handoff');
  return params.size === 1 && token && HANDOFF_TOKEN.test(token) ? token : null;
}

@Injectable({ providedIn: 'root' })
export class WaitlistHandoff {
  private waitlistId?: string;
  prepare(waitlistId: string): void { this.waitlistId = waitlistId; }

  async issue(): Promise<HandoffTicket | null> {
    const config = environment as typeof environment & { handoffApi?: string; firestoreEmulator?: unknown };
    if (!config.handoffApi || !this.waitlistId) return null;
    // Keep capability issuance on the first-party service; test fixtures are local demo projects only.
    if (!/^\/api\/[a-zA-Z0-9/-]+$/.test(config.handoffApi)) throw new Error('Invalid handoff service.');
    const fixture = !!config.firestoreEmulator && environment.firebase.projectId.startsWith('demo-') &&
      ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (fixture) headers['X-DreamSeal-Fixture'] = 'synthetic-only';
    else {
      const user = getAuth().currentUser;
      if (!user) return null;
      headers['Authorization'] = `Bearer ${await user.getIdToken()}`;
    }
    const response = await fetch(config.handoffApi, {
      method: 'POST', headers, body: JSON.stringify({ waitlistId: this.waitlistId }),
      cache: 'no-store', credentials: 'same-origin', referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error('Handoff unavailable.');
    const ticket: HandoffTicket = await response.json();
    const lifetime = Date.parse(ticket.expiresAt) - Date.now();
    if (!HANDOFF_TOKEN.test(ticket.token) || !Number.isFinite(lifetime) || lifetime <= 0 || lifetime > 600000) {
      throw new Error('Invalid handoff ticket.');
    }
    return ticket;
  }
}
