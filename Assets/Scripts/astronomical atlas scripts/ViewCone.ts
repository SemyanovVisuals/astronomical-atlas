import { CelestialBody } from './CelestialBody';
import { GeoSensorManager } from './GeoSensorManager';
import { coneWeight } from './SkyMath';

const RAD_TO_DEG = 180 / Math.PI;

/**
 * A circular region of the sky centred on the look direction. Bodies inside it grow (Gaussian in
 * their angle from the centre) and show their label; the one closest to the centre is selected.
 */
@component
export class ViewCone extends BaseScriptComponent {
  @input
  @hint('Supplies the bodies and the head')
  sky: GeoSensorManager;
  @input
  @hint('Cone radius in degrees, measured from the look direction')
  coneRadius: number = 15;
  @input
  @hint('Size multiplier for a body at the cone centre')
  maxScale: number = 2;
  @input
  @allowUndefined
  @hint('Outline material with lineWeight/lineColor (SIK TargetOutlineMaterial); a configured copy is used')
  outlineMaterial: Material;
  @input
  @widget(new ColorWidget())
  outlineColor: vec4 = new vec4(1, 0.85, 0.3, 1); // warm yellow; black would be invisible on Spectacles
  @input
  @hint('Outline thickness as a fraction of the body radius (0.08 = 8%)')
  outlineWidth: number = 0.08;

  private outline: Material | null = null;
  private _selected: CelestialBody | null = null;

  /** The body closest to the look direction, or null when the cone is empty. */
  get selected(): CelestialBody | null {
    return this._selected;
  }

  onAwake() {
    if (this.outlineMaterial) {
      this.outline = this.outlineMaterial.clone();
      this.outline.mainPass.lineColor = this.outlineColor;
    }
    // Late update: bodies are already at this frame's positions (placed in GeoSensorManager's update).
    this.createEvent('LateUpdateEvent').bind(() => this.update());
  }

  private update() {
    const head = this.sky.headObject.getTransform();
    const look = head.back;
    const headPos = head.getWorldPosition();

    let best: CelestialBody | null = null;
    let bestAngle = this.coneRadius;
    for (const b of this.sky.celestialBodies) {
      if (!b || !b.getSceneObject().enabled) continue; // not placed yet
      const toBody = b.getSceneObject().getTransform().getWorldPosition().sub(headPos).normalize();
      const angle = look.angleTo(toBody) * RAD_TO_DEG;
      const w = coneWeight(angle, this.coneRadius);
      b.setFocus(w, 1 + (this.maxScale - 1) * w, toBody);
      if (angle < bestAngle) {
        best = b;
        bestAngle = angle;
      }
    }

    if (best === this._selected) return;
    this._selected?.setOutline(null);
    if (best && this.outline) {
      // The shader offsets vertices along their normals by lineWeight in mesh (object) units.
      this.outline.mainPass.lineWeight = this.outlineWidth * best.radius;
    }
    best?.setOutline(this.outline);
    this._selected = best;
  }
}
