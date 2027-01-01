import { Vector3, type OrthographicCamera } from 'three';

/** Default arrow colour for treasure (yellow). */
export const TREASURE_COLOR = '#ffd166';
/** Colour for the post-collection landing-zone arrow (green). */
export const LANDING_COLOR = '#4ade80';

/** A world-space target the indicator can point at (e.g. a Treasure or the landing platform). */
export interface IndicatorTarget {
  position: { x: number; y: number };
  collected: boolean;
  /** Arrow fill colour; defaults to treasure yellow. */
  color?: string;
  /**
   * Optional world-space extent along `extentDir` (unit direction): when set,
   * the arrow also appears when only part of the extent is off-screen, aiming
   * at whichever end crosses the viewport edge.
   */
  extentDir?: { x: number; y: number };
  extentHalf?: number;
}

/** Arrow glyph size in CSS pixels. */
const ARROW_SIZE = 24;
/** Keep arrows this many pixels inside the viewport edge so they never clip. */
const EDGE_INSET = 30;

/**
 * Off-screen objective indicators (treasures, then the landing platform once all
 * treasure is collected).
 *
 * For every visible off-screen target a small arrow is placed on the viewport
 * border pointing toward it. The arrows live in the DOM overlay and are
 * repositioned every frame from the Game loop. Treasures use yellow arrows;
 * when every treasure is collected the landing platform bar can be passed with
 * an extent so the arrow also appears when only part of the bar is off-screen.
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

      const aim = this.aimPoint(target, camera);
      if (aim === null) {
        continue; // fully on screen — no arrow needed
      }

      // World -> NDC -> screen pixels.
      this.scratch.set(aim.x, aim.y, 0);
      this.scratch.project(camera);
      const screenX = ((this.scratch.x + 1) / 2) * viewportWidth;
      const screenY = ((1 - this.scratch.y) / 2) * viewportHeight;

      if (screenX >= 0 && screenX <= viewportWidth && screenY >= 0 && screenY <= viewportHeight) {
        continue;
      }

      // Direction from the viewport centre toward the aim point (screen space, y down).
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
      this.paintArrow(arrow, target.color ?? TREASURE_COLOR);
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

  /**
   * World-space aim point for a target, or null when it is fully on-screen.
   *
   * With an extent (the landing platform bar), the target counts as off-screen
   * when only part of the extent crosses the viewport edge; the aim point then
   * becomes the off-screen end so the arrow points at the clipped part of the
   * landing zone. Without an extent the classic centre-based behaviour applies.
   */
  private aimPoint(
    target: IndicatorTarget,
    camera: OrthographicCamera,
  ): { x: number; y: number } | null {
    const dir = target.extentDir;
    const half = target.extentHalf;

    if (dir && half !== undefined) {
      const center = target.position;
      const endA = { x: center.x + dir.x * half, y: center.y + dir.y * half };
      const endB = { x: center.x - dir.x * half, y: center.y - dir.y * half };
      if (
        this.onScreen(center, camera) &&
        this.onScreen(endA, camera) &&
        this.onScreen(endB, camera)
      ) {
        return null;
      }
      if (!this.onScreen(center, camera)) {
        return center; // centre is off-screen: aim at it (classic behaviour)
      }
      // Partially visible: aim at whichever end is off-screen.
      return this.onScreen(endA, camera) ? endB : endA;
    }

    return this.onScreen(target.position, camera) ? null : target.position;
  }

  /** True when a world point projects fully inside the viewport (NDC in range). */
  private onScreen(pos: { x: number; y: number }, camera: OrthographicCamera): boolean {
    this.scratch.set(pos.x, pos.y, 0);
    this.scratch.project(camera);
    return (
      this.scratch.x >= -1 &&
      this.scratch.x <= 1 &&
      this.scratch.y >= -1 &&
      this.scratch.y <= 1
    );
  }

  /** Colour the arrow for the target (yellow for treasures, green for the landing platform). */
  private paintArrow(arrow: HTMLDivElement, color: string): void {
    const path = arrow.querySelector('path');
    if (path) {
      path.setAttribute('fill', color);
    }
    arrow.classList.toggle('green', color === LANDING_COLOR);
  }
}

function buildArrow(): HTMLDivElement {
  const arrow = document.createElement('div');
  arrow.className = 'offscreen-arrow';
  // Static, trusted markup: a right-pointing navigation arrow.
  arrow.innerHTML =
    '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">' +
    '<path d="M6 4 L20 12 L6 20 L10 12 Z" fill="' + TREASURE_COLOR + '"></path>' +
    '</svg>';
  arrow.style.display = 'none';
  return arrow;
}
