import {
  AfterViewInit, Component, CUSTOM_ELEMENTS_SCHEMA, ElementRef, NgZone,
  OnDestroy, ViewChild, signal
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { WaitlistSignup } from '../waitlist-signup/waitlist-signup';

export function chapterMotion(progress: number) {
  const p = Math.max(0, Math.min(3, progress));
  const index = Math.min(2, Math.floor(p));
  const fraction = p - index;
  const eased = fraction * fraction * (3 - 2 * fraction);
  const sides = [1, -1, 1, -1];
  return {
    side: sides[index] + (sides[index + 1] - sides[index]) * eased,
    rotation: Math.sin(fraction * Math.PI) * (sides[index + 1] > sides[index] ? 7 : -7),
    scale: 1 - Math.sin(fraction * Math.PI) * 0.07,
    maskOpacity: Math.max(0, 1 - p * 2),
    phoneOpacity: Math.min(1, Math.max(0, (p - 0.2) * 2)),
    chapter: Math.round(p),
    copyOpacities: sides.map((_, chapter) => Math.max(0, 1 - Math.abs(p - chapter) * 1.8))
  };
}

export function snapChapter(progress: number, direction: number): number | null {
  if (progress < 0 || progress > 3) return null;
  return Math.max(0, Math.min(3, Math.round(progress + Math.sign(direction) * .3)));
}

@Component({
  selector: 'app-hero', imports: [WaitlistSignup, NgTemplateOutlet], templateUrl: './hero.html',
  styleUrl: './hero.css', schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class Hero implements AfterViewInit, OnDestroy {
  @ViewChild('track', { static: true }) private track!: ElementRef<HTMLElement>;
  @ViewChild('stage', { static: true }) private stage!: ElementRef<HTMLElement>;
  @ViewChild('signup', { static: true }) private signup!: ElementRef<HTMLDialogElement>;
  protected readonly activeChapter = signal(0);
  protected readonly expandedHeader = signal(false);
  protected readonly rotationDelay = signal(0);
  protected readonly reducedMotion = signal(matchMedia('(prefers-reduced-motion: reduce)').matches);
  protected readonly chapters = [
    { label: 'Comfort', title: 'You deserve a custom-fit CPAP mask.',
      body: 'We are creating hyper-personalized masks from a facial scan and survey questions—all from the comfort of your iPhone.' },
    { label: 'Scan', title: 'Scan your face. In 30 seconds.',
      body: 'A simple guided scan captures the contours of your face, so we can design around your anatomy.' },
    { label: 'Personalize', title: 'Your face is only part of the fit.',
      body: "Tell us how you sleep, your comfort preferences, and what hasn’t worked before. Your answers help us design around you." },
    { label: 'Delivery', title: 'A tap away. Delivered to your door.',
      body: 'Your scan. Your preferences. A mask made around you, with a simple path from your iPhone to your doorstep.' }
  ].map(chapter => ({ ...chapter, words: chapter.title.split(' ') }));
  protected readonly stacked = signal(matchMedia('(max-width: 899px), (max-height: 600px)').matches ||
    matchMedia('(prefers-reduced-motion: reduce)').matches);
  private readonly titleObserver = new ResizeObserver(entries => {
    for (const entry of entries) {
      const title = entry.target as HTMLElement;
      title.style.setProperty('--title-width', `${title.clientWidth}px`);
      title.style.setProperty('--title-height', `${title.clientHeight}px`);
      for (const word of title.querySelectorAll<HTMLElement>('.word')) {
        word.style.setProperty('--word-x', `${word.offsetLeft}px`);
        word.style.setProperty('--word-y', `${word.offsetTop}px`);
      }
    }
  });
  private frame = 0;
  private snapTimer?: ReturnType<typeof setTimeout>;
  private previousScroll = scrollY;
  private scrollDirection = 0;
  private lastFocus: HTMLElement | null = null;
  private readonly mobile = matchMedia('(max-width: 899px), (max-height: 600px)');
  private readonly reduced = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(private readonly zone: NgZone) {}

  ngAfterViewInit(): void {
    document.documentElement.classList.add('dreamseal-landing');
    this.zone.runOutsideAngular(() => {
      this.stage.nativeElement.querySelectorAll('.chapter-title').forEach(title => this.titleObserver.observe(title));
      window.addEventListener('scroll', this.requestFrame, { passive: true });
      window.addEventListener('resize', this.requestFrame, { passive: true });
      this.mobile.addEventListener('change', this.requestFrame);
      this.reduced.addEventListener('change', this.requestFrame);
      this.updateStage();
    });
  }

  private readonly requestFrame = () => {
    const delta = scrollY - this.previousScroll;
    if (Math.abs(delta) > 1) this.scrollDirection = Math.sign(delta);
    this.previousScroll = scrollY;
    clearTimeout(this.snapTimer);
    this.snapTimer = setTimeout(this.settleChapter, 90);
    if (!this.frame) this.frame = requestAnimationFrame(() => {
      this.frame = 0; this.updateStage();
    });
  };

  private updateStage(): void {
    const stacked = this.mobile.matches || this.reduced.matches;
    if (this.reduced.matches !== this.reducedMotion()) this.zone.run(() => this.reducedMotion.set(this.reduced.matches));
    if (stacked !== this.stacked()) this.zone.run(() => this.stacked.set(stacked));
    this.loadMaskViewer();
    const rect = this.track.nativeElement.getBoundingClientRect();
    const progress = Math.max(0, Math.min(3, -rect.top / window.innerHeight));
    const expanded = scrollY > innerHeight * 0.18;
    if (expanded !== this.expandedHeader()) this.zone.run(() => this.expandedHeader.set(expanded));
    const stage = this.stage.nativeElement;
    const motion = chapterMotion(progress);
    stage.style.setProperty('--side', String(motion.side));
    stage.style.setProperty('--roll', `${motion.rotation}deg`);
    stage.style.setProperty('--scale', String(motion.scale));
    stage.style.setProperty('--mask-opacity', String(motion.maskOpacity));
    stage.style.setProperty('--phone-opacity', String(motion.phoneOpacity));
    for (const [index, copy] of [...stage.querySelectorAll<HTMLElement>('.chapter-copy')].entries()) {
      const distance = progress - index;
      copy.style.setProperty('--copy-opacity', String(motion.copyOpacities[index]));
      copy.style.setProperty('--copy-y', `${distance * -70}px`);
    }
    if (motion.chapter !== this.activeChapter()) this.zone.run(() => this.activeChapter.set(motion.chapter));
  }

  private readonly settleChapter = () => {
    if (this.stacked() || this.signup.nativeElement.open) return;
    const start = this.track.nativeElement.getBoundingClientRect().top + scrollY;
    const progress = (scrollY - start) / innerHeight;
    const chapter = snapChapter(progress, this.scrollDirection);
    if (chapter === null) return;
    const top = start + chapter * innerHeight;
    if (Math.abs(top - scrollY) > 2) scrollTo({ top, behavior: 'smooth' });
  };

  private loadMaskViewer(): void {
    if (!customElements.get('model-viewer') && !document.querySelector('script[data-mask-viewer]')) {
      const script = document.createElement('script');
      script.type = 'module'; script.src = '/mask/model-viewer.min.js';
      script.dataset['maskViewer'] = ''; document.head.appendChild(script);
    }
  }

  protected prepareMaskViewer(event: Event): void {
    const viewer = event.target as HTMLElement;
    viewer.shadowRoot?.querySelector('.userInput')?.setAttribute('part', 'camera-controls');
  }

  protected goToChapter(index: number): void {
    const element = this.mobile.matches || this.reduced.matches
      ? document.getElementById(`chapter-${index}`) : this.track.nativeElement;
    if (!element) return;
    const top = this.mobile.matches || this.reduced.matches
      ? element.getBoundingClientRect().top + scrollY - 96
      : this.track.nativeElement.getBoundingClientRect().top + scrollY + index * innerHeight;
    scrollTo({ top, behavior: this.reduced.matches ? 'instant' : 'smooth' });
  }

  protected openSignup(): void {
    this.lastFocus = document.activeElement as HTMLElement;
    this.signup.nativeElement.showModal();
  }

  protected closeSignup(): void {
    this.signup.nativeElement.close();
    this.lastFocus?.focus({ preventScroll: true });
  }

  protected closeOnBackdrop(event: MouseEvent): void {
    if (event.target === this.signup.nativeElement) {
      const rect = this.signup.nativeElement.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) this.closeSignup();
    }
  }

  ngOnDestroy(): void {
    document.documentElement.classList.remove('dreamseal-landing');
    this.titleObserver.disconnect();
    cancelAnimationFrame(this.frame);
    clearTimeout(this.snapTimer);
    window.removeEventListener('scroll', this.requestFrame);
    window.removeEventListener('resize', this.requestFrame);
    this.mobile.removeEventListener('change', this.requestFrame);
    this.reduced.removeEventListener('change', this.requestFrame);
    this.signup.nativeElement.close();
  }
}
