import { Body } from './astronomy';

/** Marks a scene object as a sky body; GeoSensorManager computes and applies its position. */
@component
export class CelestialBody extends BaseScriptComponent {
  @input
  @hint('Sun, Moon, Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune. Empty = scene object name.')
  bodyName: string = '';

  body: Body | undefined;
  azimuth: number | undefined;
  altitude: number | undefined;

  onAwake() {
    const name = this.bodyName || this.getSceneObject().name;
    if (name in Body && name !== Body.Earth) {
      this.body = name as Body;
    } else {
      print('CelestialBody: "' + name + '" is not a valid sky body, ignoring.');
    }
  }
}
