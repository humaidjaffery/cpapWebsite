import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { chapterMotion, Hero, snapChapter } from './hero';

describe('Hero', () => {
  beforeAll(() => {
    if (!customElements.get('model-viewer')) customElements.define('model-viewer', class extends HTMLElement {});
  });
  let fixture: ComponentFixture<Hero>;
  let media: Map<string, MediaQueryList>;
  let mediaMatches: Map<string, boolean>;
  beforeEach(async () => {
    media = new Map();
    mediaMatches = new Map();
    const match = window.matchMedia.bind(window);
    spyOn(window, 'matchMedia').and.callFake(query => {
      if (!media.has(query)) {
        const result = match(query);
        spyOnProperty(result, 'matches', 'get').and.callFake(() => mediaMatches.get(query) ?? false);
        media.set(query, result);
      }
      return media.get(query)!;
    });
    await TestBed.configureTestingModule({ imports: [Hero], providers: [provideRouter([])] }).compileComponents();
    fixture = TestBed.createComponent(Hero);
    fixture.detectChanges();
  });
  afterEach(() => fixture.destroy());

  function setMedia(query: string, matches: boolean): void {
    mediaMatches.set(query, matches);
    media.get(query)!.dispatchEvent(new Event('change'));
    tick(20);
    fixture.detectChanges();
  }

  it('enables drag and automatic rotation without a separate playback control', () => {
    const viewer = fixture.nativeElement.querySelector('model-viewer');
    expect(fixture.nativeElement.querySelectorAll('model-viewer').length).toBe(1);
    expect(viewer.hasAttribute('camera-controls')).toBeTrue();
    expect(viewer.hasAttribute('auto-rotate')).toBeTrue();
    expect(viewer.getAttribute('auto-rotate-delay')).toBe('0');
    expect(viewer.getAttribute('shadow-intensity')).toBe('0');
    expect(viewer.getAttribute('touch-action')).toBe('pan-y');
    expect(viewer.hasAttribute('disable-zoom')).toBeTrue();
    expect(viewer.querySelector('[slot=poster]')).not.toBeNull();
    expect(viewer.closest('[aria-hidden=true]')).toBeNull();
    expect(fixture.nativeElement.querySelector('.mask-visual button')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Drag to rotate');
  });

  it('starts spinning immediately and adds the idle delay only after interaction', () => {
    const viewer = fixture.nativeElement.querySelector('model-viewer');
    viewer.dispatchEvent(new PointerEvent('pointerdown'));
    fixture.detectChanges();
    expect(viewer.getAttribute('auto-rotate-delay')).toBe('3000');
  });

  it('exposes the viewer focus target so pointer clicks do not draw a frame', () => {
    const viewer = fixture.nativeElement.querySelector('model-viewer');
    const input = document.createElement('div');
    input.className = 'userInput';
    viewer.attachShadow({ mode: 'open' }).append(input);
    viewer.dispatchEvent(new Event('load'));
    expect(input.getAttribute('part')).toBe('camera-controls');
  });

  it('keeps the original interactive face scan when switching between mobile and desktop', fakeAsync(() => {
    const query = '(max-width: 899px)';
    const desktopViewer = fixture.nativeElement.querySelector('.mask-visual model-viewer');
    setMedia(query, true);
    const mobileViewer = fixture.nativeElement.querySelector('#chapter-0 model-viewer');
    expect(fixture.nativeElement.querySelectorAll('model-viewer').length).toBe(1);
    expect(mobileViewer.getAttribute('src')).toBe(desktopViewer.getAttribute('src'));
    expect(mobileViewer.getAttribute('touch-action')).toBe('pan-y');
    setMedia(query, false);
    expect(fixture.nativeElement.querySelectorAll('model-viewer').length).toBe(1);
    expect(fixture.nativeElement.querySelector('.mask-visual model-viewer')).not.toBeNull();
    tick(100);
  }));

  it('disables automatic motion when the reduced-motion preference changes', fakeAsync(() => {
    const query = '(prefers-reduced-motion: reduce)';
    setMedia(query, true);
    const viewer = fixture.nativeElement.querySelector('model-viewer');
    expect(viewer.hasAttribute('auto-rotate')).toBeFalse();
    expect(viewer.hasAttribute('camera-controls')).toBeTrue();
    expect(fixture.nativeElement.querySelector('.mobile-mask button')).toBeNull();
    setMedia(query, false);
    expect(fixture.nativeElement.querySelector('model-viewer').hasAttribute('auto-rotate')).toBeTrue();
    tick(100);
  }));

  it('shows inline email signup only in the first chapter and keeps the header signup dialog', () => {
    expect(fixture.nativeElement.querySelectorAll('.chapter-copy').length).toBe(4);
    expect(fixture.nativeElement.querySelectorAll('.chapter-copy app-waitlist-signup').length).toBe(1);
    expect(fixture.nativeElement.querySelector('#chapter-0 input[type=email]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.chapter-copy .chapter-lead')).toBeNull();
    expect(fixture.nativeElement.querySelector('app-waitlist-signup input[type=checkbox]')).toBeNull();
    expect(fixture.nativeElement.querySelector('.chapter-copy .widget-waitlist-perks')).toBeNull();
    expect(fixture.nativeElement.querySelector('.chapter-copy app-medical-disclaimer')).toBeNull();
    fixture.nativeElement.querySelector('.header-actions button').click();
    expect(fixture.nativeElement.querySelector('dialog').open).toBeTrue();
  });

  it('opens and closes the same email dialog from each chapter', () => {
    const element = fixture.nativeElement as HTMLElement;
    const dialog = element.querySelector('dialog')!;
    const buttons = element.querySelectorAll<HTMLButtonElement>('.chapter-cta');
    expect(buttons.length).toBe(4);
    for (const button of buttons) {
      button.click();
      expect(dialog.open).toBeTrue();
      expect(dialog.querySelector('input[type=email]')).not.toBeNull();
      dialog.querySelector<HTMLButtonElement>('.dialog-close')!.click();
      expect(dialog.open).toBeFalse();
    }
  });

  it('lands the visual on alternating sides and clamps overscroll', () => {
    expect([-1, 0, 1, 2, 3, 4].map(p => chapterMotion(p).side)).toEqual([1, 1, -1, 1, -1, -1]);
    expect(chapterMotion(3).chapter).toBe(3);
    expect(chapterMotion(3).scale).toBe(1);
    expect(chapterMotion(0).phoneOpacity).toBe(0);
    expect(chapterMotion(1).maskOpacity).toBe(0);
  });

  it('passes through the center with a gentle tilt and identical reverse-scroll geometry', () => {
    expect(chapterMotion(1.5).side).toBe(0);
    expect(chapterMotion(1.5).rotation).toBe(7);
    expect(chapterMotion(1.5).scale).toBeCloseTo(.93);
    expect(chapterMotion(.49999).side).toBeGreaterThan(chapterMotion(.50001).side);
  });

  it('shows the desktop clusters behind the stopped phone and hides them while it travels', fakeAsync(() => {
    const element = fixture.nativeElement as HTMLElement;
    const track = element.querySelector('.story-track')!;
    const bounds = spyOn(track, 'getBoundingClientRect');
    const position = (chapter: number) => {
      bounds.and.returnValue(new DOMRect(0, -chapter * innerHeight, innerWidth, 4 * innerHeight));
      window.dispatchEvent(new Event('scroll'));
      tick(20);
      fixture.detectChanges();
      return element.querySelector<HTMLElement>('.phone-point-clouds');
    };

    expect(position(0)).toBeNull();
    expect(position(.75)).toBeNull();
    expect(element.querySelector('.chapter-copy.on')?.id).toBe('chapter-1');
    const leftClusters = position(1)!;
    expect(leftClusters.parentElement).toBe(element.querySelector<HTMLElement>('.story-stage'));
    expect(leftClusters.style.getPropertyValue('--cloud-side')).toBe('-1');
    expect(position(1.25)).toBeNull();
    const rightClusters = position(2)!;
    expect(rightClusters).not.toBe(leftClusters);
    expect(rightClusters.style.getPropertyValue('--cloud-side')).toBe('1');
    tick(100);
  }));

  it('starts with the centered header and no right-side chapter control', () => {
    expect(fixture.nativeElement.querySelector('.chapter-nav')).toBeNull();
    expect(fixture.nativeElement.querySelector('header').classList.contains('expanded')).toBeFalse();
    expect(fixture.nativeElement.querySelector('.header-actions').hasAttribute('inert')).toBeTrue();
  });

  it('makes incoming copy faintly visible before the midpoint handoff', () => {
    expect(chapterMotion(.5).copyOpacities[1]).toBeCloseTo(.1);
    expect(chapterMotion(1).copyOpacities[1]).toBe(1);
    expect(chapterMotion(1).copyOpacities[0]).toBe(0);
  });

  it('settles deliberate short scrolls in either direction and leaves the footer free', () => {
    expect(snapChapter(.4, 1)).toBe(1);
    expect(snapChapter(.6, -1)).toBe(0);
    expect(snapChapter(.1, 1)).toBe(0);
    expect(snapChapter(1, 1)).toBe(1);
    expect(snapChapter(3.2, -1)).toBeNull();
    expect(snapChapter(-.1, 1)).toBeNull();
  });

});
