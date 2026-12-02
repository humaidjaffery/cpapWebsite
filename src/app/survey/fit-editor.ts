import { AfterViewInit, Component, ElementRef, Input, OnChanges, OnDestroy, output, ViewChild } from '@angular/core';
import { nearestBandPoint, type TemplateMesh } from './fit-geometry';
import {
  BAND_POINTS, defaultMeshFit, isFitPreference, toMeshFit,
  type FitPoint, type FitPreference, type MeshFitPreference
} from './fit-preference';
import type { createFitScene } from './fit-scene';

@Component({
  selector: 'app-fit-editor', templateUrl: './fit-editor.html', styleUrl: './fit-editor.css'
})
export class FitEditor implements AfterViewInit, OnChanges, OnDestroy {
  @Input() value?: FitPreference;
  readonly valueChange = output<FitPreference | undefined>();
  @ViewChild('canvas', { static: true }) private canvas!: ElementRef<HTMLCanvasElement>;
  protected readonly points = BAND_POINTS;
  protected selected = 0;
  protected loading = true;
  protected unavailable = false;
  protected hint = '';
  private readonly controller = new AbortController();
  private scene?: ReturnType<typeof createFitScene>;
  private fit = defaultMeshFit();
  private dragPointer?: number;

  ngOnChanges(): void {
    const fit = toMeshFit(this.value);
    if (fit === this.fit) return;
    this.fit = fit;
    this.scene?.draw(fit, this.selected);
  }

  async ngAfterViewInit(): Promise<void> {
    const { signal } = this.controller;
    try {
      const [response, { createFitScene }] = await Promise.all([
        fetch('/fit/meshmonk-template.json', { signal }),
        import('./fit-scene')
      ]);
      if (!response.ok) throw new Error('Template unavailable');
      const mesh: TemplateMesh = await response.json();
      if (signal.aborted) return;
      this.scene = createFitScene(this.canvas.nativeElement, mesh);
      if (!this.scene.draw(this.fit, this.selected)) {
        this.fit = defaultMeshFit();
        this.scene.draw(this.fit, this.selected);
      }
    } catch {
      if (!signal.aborted) this.unavailable = true;
    } finally {
      if (!signal.aborted) this.loading = false;
    }
  }

  protected start(event: PointerEvent): void {
    if (!this.scene || this.dragPointer !== undefined || !event.isPrimary || event.button !== 0) return;
    const point = this.scene.hit(event);
    const { index, distance } = nearestBandPoint(this.fit, point);
    const onHandle = distance <= this.scene.handleRadius(index);
    if (!onHandle && !this.scene.canPlace(point)) return;

    const canvas = this.canvas.nativeElement;
    canvas.focus({ preventScroll: true });
    this.selected = index;
    this.dragPointer = event.pointerId;
    canvas.setPointerCapture(event.pointerId);
    this.hint = '';
    if (onHandle || !this.update(point)) this.scene.draw(this.fit, this.selected);
  }

  protected drag(event: PointerEvent): void {
    if (event.pointerId !== this.dragPointer || !this.scene) return;
    const point = this.scene.hit(event);
    if (this.scene.canPlace(point)) this.update(point);
  }

  protected stop(event: PointerEvent): void {
    if (event.pointerId === this.dragPointer) this.dragPointer = undefined;
  }

  protected keyboard(event: KeyboardEvent): void {
    if (!this.scene || this.dragPointer !== undefined) return;
    if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault();
      const direction = event.key === 'PageUp' ? -1 : 1;
      this.selected = (this.selected + direction + this.points.length) % this.points.length;
      this.hint = '';
      this.scene.draw(this.fit, this.selected);
      return;
    }
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const current = this.fit.half[this.selected];
    const dx = event.key === 'ArrowRight' ? .5 : event.key === 'ArrowLeft' ? -.5 : 0;
    const x = Math.max(0, current.x + dx);
    const y = current.y + (event.key === 'ArrowUp' ? .5 : event.key === 'ArrowDown' ? -.5 : 0);
    this.update({ x: x + this.fit.center.x, y });
  }

  private update(point: FitPoint): boolean {
    const next = structuredClone(this.fit);
    const snap = (n: number) => Math.round(n * 2) / 2;
    const onAxis = this.selected === 0 || this.selected === next.half.length - 1;
    next.half[this.selected] = {
      x: onAxis ? 0 : snap(Math.abs(point.x - next.center.x)),
      y: snap(point.y)
    };
    const { half } = next;
    if (!isFitPreference(next) || half[0].y - half[6].y < 30 ||
        half.slice(1).some((point, i) => Math.hypot(point.x - half[i].x, point.y - half[i].y) < .5) ||
        !this.scene?.draw(next, this.selected)) {
      this.hint = 'Keep the mask outline on the face.';
      return false;
    }
    this.hint = '';
    this.fit = next;
    this.valueChange.emit(next);
    return true;
  }

  protected reset(): void {
    this.fit = defaultMeshFit();
    this.selected = 0;
    this.dragPointer = undefined;
    this.hint = '';
    this.scene?.draw(this.fit, this.selected);
    this.valueChange.emit(undefined);
  }

  ngOnDestroy(): void {
    this.controller.abort();
    this.scene?.destroy();
  }
}
