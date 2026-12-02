import { Component, OnDestroy, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toDataURL } from 'qrcode';
import { HandoffTicket, readHandoffToken, WaitlistHandoff } from './handoff.service';

@Component({
  selector: 'app-handoff', imports: [RouterLink], templateUrl: './handoff.html', styleUrl: './handoff.css'
})
export class Handoff implements OnInit, OnDestroy {
  protected readonly continuation = location.pathname === '/continue-in-app';
  protected state: 'loading' | 'ready' | 'unavailable' | 'error' | 'expired' | 'missing' = 'loading';
  protected qr = '';
  protected link = '';
  protected appLink = '';
  protected expires = '';
  protected copied = '';
  private timer?: ReturnType<typeof setTimeout>;

  constructor(private readonly handoff: WaitlistHandoff) {}

  async ngOnInit(): Promise<void> {
    if (this.continuation) {
      const token = readHandoffToken(location.hash);
      // Keep the bearer token out of subsequent history, referrers, and analytics.
      history.replaceState(history.state, '', location.pathname);
      if (!token) { this.state = 'missing'; return; }
      this.appLink = `dreamseal://waitlist?token=${encodeURIComponent(token)}`;
      this.state = 'ready';
    } else await this.generate();
  }

  protected async generate(): Promise<void> {
    if (this.state === 'loading' && this.link) return;
    this.state = 'loading'; this.qr = ''; this.link = ''; this.appLink = '';
    clearTimeout(this.timer);
    try {
      const ticket = await this.handoff.issue();
      if (!ticket) { this.state = 'unavailable'; return; }
      await this.showTicket(ticket);
    } catch { this.state = 'error'; }
  }

  private async showTicket(ticket: HandoffTicket): Promise<void> {
    const link = `${location.origin}/continue-in-app#handoff=${ticket.token}`;
    this.qr = await toDataURL(link, { width: 256, margin: 4, errorCorrectionLevel: 'M' });
    this.link = link;
    this.appLink = `dreamseal://waitlist?token=${ticket.token}`;
    this.expires = new Date(ticket.expiresAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    this.state = 'ready';
    this.timer = setTimeout(() => {
      this.state = 'expired'; this.qr = ''; this.link = ''; this.appLink = ''; this.copied = '';
    }, Math.max(0, Date.parse(ticket.expiresAt) - Date.now()));
  }

  protected async copy(): Promise<void> {
    try { await navigator.clipboard.writeText(this.link); this.copied = 'Link copied. Share it only with your own device.'; }
    catch { this.copied = 'Copy is unavailable. Use the open link above or scan the QR code.'; }
  }

  ngOnDestroy(): void { clearTimeout(this.timer); this.link = ''; this.appLink = ''; this.qr = ''; }
}
