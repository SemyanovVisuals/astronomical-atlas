import { Body } from './astronomy';

/**
 * Marks a scene object as a sky body. GeoSensorManager computes and applies its position;
 * ViewCone tells it how much it is looked at, and this shows that (scale, label, outline).
 */
@component
export class CelestialBody extends BaseScriptComponent {
  @input
  @hint('Sun, Moon, Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune. Empty = scene object name.')
  bodyName: string = '';
  @input
  @allowUndefined
  @hint('Text prefab shown while the body is in view; offset and size are set in the prefab')
  labelPrefab: ObjectPrefab;

  body: Body | undefined;
  azimuth: number | undefined;
  altitude: number | undefined;
  /** Radius of the body's main mesh, in mesh units. */
  radius = 0;

  private baseScale: vec3;
  private label: SceneObject | undefined;
  private meshes: { visual: RenderMeshVisual; materials: Material[] }[] = [];

  onAwake() {
    const obj = this.getSceneObject();
    const name = this.bodyName || obj.name;
    if (name in Body && name !== Body.Earth) {
      this.body = name as Body;
    } else {
      print('CelestialBody: "' + name + '" is not a valid sky body, ignoring.');
    }

    this.baseScale = obj.getTransform().getLocalScale();
    // Collected before the label exists, so the label is never outlined.
    this.meshes = findAll(obj, 'Component.RenderMeshVisual').map((visual) => ({
      visual,
      materials: visual.materials,
    }));
    // The first mesh is the body itself; rings (Saturn, Uranus) sit on child objects after it.
    const main = this.meshes[0]?.visual.mesh;
    if (main) this.radius = main.aabbMax.sub(main.aabbMin).x / 2;
    if (this.labelPrefab) {
      this.label = this.labelPrefab.instantiate(obj);
      for (const text of findAll(this.label, 'Component.Text')) text.text = name;
      this.label.enabled = false;
    }
  }

  /**
   * weight: 0 = outside the view cone, 1 = at its centre. scale: size multiplier.
   * toBody: unit direction from the head to this body.
   */
  setFocus(weight: number, scale: number, toBody: vec3) {
    this.getSceneObject().getTransform().setLocalScale(this.baseScale.uniformScale(scale));
    if (!this.label) return;
    const shown = weight > 0;
    if (this.label.enabled !== shown) this.label.enabled = shown;
    // Face the head and stay level with the horizon.
    if (shown) this.label.getTransform().setWorldRotation(quat.lookAt(toBody.uniformScale(-1), vec3.up()));
  }

  /** Shows the outline material behind the body's own materials; null removes it. */
  setOutline(outline: Material | null) {
    for (const m of this.meshes) {
      m.visual.materials = outline ? [outline, ...m.materials] : m.materials;
    }
  }
}

/** All components of a type on obj and its descendants. */
function findAll<K extends keyof ComponentNameMap>(obj: SceneObject, type: K): ComponentNameMap[K][] {
  const found = obj.getComponents(type);
  for (let i = 0; i < obj.getChildrenCount(); i++) found.push(...findAll(obj.getChild(i), type));
  return found;
}
