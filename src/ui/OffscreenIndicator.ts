import { Vector3, type OrthographicCamera } from 'three';

/** A world-space target the indicator can point at (e.g. a Treasure). */
export interface IndicatorTarget {
  position: { x: number; y: number };
  collected: boolean;
}

/** Arrow glyph size in CSS pixels. */
const ARROW_SIZE = 24;
/** Keep arrows this many pixels inside the viewport edge so they never clip. */
const EDGE_INSET = 30;

/**
 * Off-screen treasure indicators.
 *
 * For every treasure whose centre is outside the viewport, a small yellow arrow
 * is placed on the viewport border pointing toward it. The arrows live in the
 * DOM overlay and are repositioned every frame from the Game loop.
 */
export class OffscreenIndicator {
  readonly element: HTMLDivElement;

  private readonly arrows: HTMLDivElement[] = [];
  private readonly scratch = new Vector3();

  constructor() {
    this.element = document.createElement('div');
    this.element.className = 'offscreen-indicators';
  }

  /**
   * Update the arrows for the given targets.
   *
   * @param camera projects world positions to screen space. Its world matrix is
   *   assumed to be current (SceneManager.updateCamera keeps it fresh).
   * @param viewportWidth/Height the canvas size in CSS pixels.
   */
  update(
    targets: readonly IndicatorTarget[],
    camera: OrthographicCamera,
    viewportWidth: number,
    viewportHeight: number,
  ): void {
    const centerX = viewportWidth / 2;
    const centerY = viewportHeight / 2;
    const halfWidth = centerX - EDGE_INSET;
    const halfHeight = centerY - EDGE_INSET;

    let used = 0;
    for (const target of targets) {
      if (target.collected) {
        continue;
      }

      // World -> NDC -> screen pixels.
      this.scratch.set(target.position.x, target.position.y, 0);
      this.scratch.project(camera);
      const screenX = ((this.scratch.x + 1) / 2) * viewportWidth;
      const screenY = ((1 - this.scratch.y) / 2) * viewportHeight;

      const onScreen =
        screenX >= 0 && screenX <= viewportWidth && screenY >= 0 && screenY <= viewportHeight;
      if (onScreen) {
        continue;
      }

      // Direction from the viewport centre toward the target (screen space, y down).
      const dx = screenX - centerX;
      const dy = screenY - centerY;
      if (dx === 0 && dy === 0) {
        continue;
      }

      // Clamp to the viewport border along this direction (first edge crossed).
      let scaleToEdge = Number.POSITIVE_INFINITY;
      if (dx !== 0) {
        scaleToEdge = Math.min(scaleToEdge, halfWidth / Math.abs(dx));
      }
      if (dy !== 0) {
        scaleToEdge = Math.min(scaleToEdge, halfHeight / Math.abs(dy));
      }
      const edgeX = centerX + dx * scaleToEdge;
      const edgeY = centerY + dy * scaleToEdge;

      // CSS rotate() is clockwise in a y-down coordinate system, matching atan2 here.
      const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

      const arrow = this.acquireArrow(used);
      arrow.style.left = `${edgeX - ARROW_SIZE / 2}px`;
      arrow.style.top = `${edgeY - ARROW_SIZE / 2}px`;
      arrow.style.transform = `rotate(${angleDeg}deg)`;
      arrow.style.display = 'block';
      used += 1;
    }

    // Hide any pooled arrows that are not needed this frame.
    for (let i = used; i < this.arrows.length; i += 1) {
      this.arrows[i].style.display = 'none';
    }
  }

  /** Hide every arrow (used when leaving gameplay). */
  hide(): void {
    for (const arrow of this.arrows) {
      arrow.style.display = 'none';
    }
  }

  dispose(): void {
    this.element.remove();
  }

  /** Reuse pooled arrow elements to avoid DOM churn each frame. */
  private acquireArrow(index: number): HTMLDivElement {
    let arrow = this.arrows[index];
    if (!arrow) {
      arrow = buildArrow();
      this.arrows[index] = arrow;
      this.element.appendChild(arrow);
    }
    return arrow;
  }
}

function buildArrow(): HTMLDivElement {
  const arrow = document.createElement('div');
  arrow.className = 'offscreen-arrow';
  // Static, trusted markup: a right-pointing navigation arrow.
  arrow.innerHTML =
    '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">' +
    '<path d="M6 4 L20 12 L6 20 L10 12 Z" fill="#ffd166"></path>' +
    '</svg>';
  arrow.style.display = 'none';
  return arrow;
}
