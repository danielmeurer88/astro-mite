import * as THREE from 'three';
import { GameConfig } from '../config/GameConfig';

/**
 * Owns everything Three.js: renderer, scene, camera, resize handling.
 *
 * The playfield is the X-Y plane; the orthographic camera looks down -Z so the
 * world reads as a top-down "solar system" view. Object meshes are added/removed
 * by the Game as levels load and unload.
 */
export class SceneManager {
  readonly scene: THREE.Scene;
  readonly camera: THREE.OrthographicCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly world: THREE.Group;

  private readonly container: HTMLElement;
  private readonly onResize = (): void => this.resize();

  /** World-space point the camera eases toward each frame (the ship). */
  private followTarget: THREE.Vector2 | null = null;
  private viewWidth = 0;
  private viewHeight = 0;
  /** Selectable zoom level (keys 1–4); higher = more zoomed in. */
  private zoomLevel: number = GameConfig.CAMERA_ZOOM_DEFAULT;
  /** Radius of the currently loaded level (0 = none loaded yet). */
  private worldRadius = 0;

  constructor(container: HTMLElement) {
    this.container = container;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#05060a');

    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000);
    this.camera.position.set(0, 0, 100);
    this.camera.lookAt(0, 0, 0);

    this.world = new THREE.Group();
    this.scene.add(this.world);

    // Lighting: ambient fill + a key light from the camera side so spheres read well.
    const ambient = new THREE.AmbientLight(0xffffff, 0.55);
    this.scene.add(ambient);
    const key = new THREE.DirectionalLight(0xffffff, 1.4);
    key.position.set(40, 60, 120);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x88aaff, 0.35);
    rim.position.set(-60, -40, 80);
    this.scene.add(rim);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(this.renderer.domElement);

    window.addEventListener('resize', this.onResize);
    this.resize();
  }

  /**
   * Frame the camera so a level of the given world radius fits at the current
   * zoom level. Called when a level loads.
   */
  setLevelExtent(worldRadius: number): void {
    this.worldRadius = worldRadius;
    this.applyCameraZoom();
  }

  /**
   * Select a camera zoom level (1–6; higher = more zoomed in). Applied
   * immediately when a level is loaded, otherwise remembered for the next one.
   */
  setZoomLevel(level: number): void {
    const clamped = Math.max(
      GameConfig.CAMERA_ZOOM_MIN,
      Math.min(GameConfig.CAMERA_ZOOM_MAX, Math.round(level)),
    );
    if (clamped === this.zoomLevel) {
      return;
    }
    this.zoomLevel = clamped;
    this.applyCameraZoom();
  }

  /** The currently selected zoom level (1–6). */
  getZoomLevel(): number {
    return this.zoomLevel;
  }

  /** Recompute the camera frustum from the loaded level's extent and zoom. */
  private applyCameraZoom(): void {
    if (this.worldRadius <= 0) {
      return;
    }
    const halfHeight = (this.worldRadius * GameConfig.CAMERA_VIEW_SCALE) / this.zoomLevel;
    this.camera.userData = { ...(this.camera.userData ?? {}), halfHeight };
    this.resize();
  }

  /** Point the camera at a world-space target (normally the ship's position). */
  setFollowTarget(target: THREE.Vector2 | null): void {
    this.followTarget = target;
  }

  /** Immediately centre the camera on the follow target (no easing swoop). */
  snapCameraToTarget(): void {
    if (this.followTarget) {
      this.camera.position.x = this.followTarget.x;
      this.camera.position.y = this.followTarget.y;
    }
  }

  /**
   * Ease the camera toward the follow target. Frame-rate independent: the
   * remaining distance shrinks exponentially. The camera keeps looking straight
   * down -Z, so only its x/y translate.
   */
  updateCamera(dt: number): void {
    if (this.followTarget) {
      const smoothing = 1 - Math.exp(-dt * GameConfig.CAMERA_FOLLOW_SPEED);
      this.camera.position.x += (this.followTarget.x - this.camera.position.x) * smoothing;
      this.camera.position.y += (this.followTarget.y - this.camera.position.y) * smoothing;
    }
    // Keep world/inverse matrices current so screen-space projections (e.g. the
    // off-screen treasure indicators) are accurate before render() runs.
    this.camera.updateMatrixWorld();
  }

  /** Current canvas size in CSS pixels (used to map NDC -> screen space). */
  getViewportSize(): { width: number; height: number } {
    return { width: this.viewWidth, height: this.viewHeight };
  }

  /** Add a mesh/group to the rendered world. */
  addObject(object: THREE.Object3D): void {
    this.world.add(object);
  }

  /** Remove and detach a previously added object. */
  removeObject(object: THREE.Object3D): void {
    this.world.remove(object);
  }

  /** Remove every child of the world group (level unload). */
  clearWorld(): void {
    for (const child of [...this.world.children]) {
      this.world.remove(child);
    }
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  resize(): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const aspect = width / Math.max(height, 1);

    const halfHeight =
      (this.camera.userData as { halfHeight?: number } | undefined)?.halfHeight ?? 200;
    this.camera.left = -halfHeight * aspect;
    this.camera.right = halfHeight * aspect;
    this.camera.top = halfHeight;
    this.camera.bottom = -halfHeight;
    this.camera.updateProjectionMatrix();

    this.viewWidth = width;
    this.viewHeight = height;
    this.renderer.setSize(width, height);
  }

  dispose(): void {
    window.removeEventListener('resize', this.onResize);
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
