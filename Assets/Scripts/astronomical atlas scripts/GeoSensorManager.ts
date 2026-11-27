require('LensStudio:RawLocationModule');
import { Equator, Horizon, MakeTime, Observer } from './astronomy';
import { CelestialBody } from './CelestialBody';
import { horizonToWorld, northFromHeading } from './SkyMath';

const LOCATION_INTERVAL = 60; // s; 1 km of travel moves planets by ~0.01°
const LOCATION_RETRY = 2;     // s; while there is no fix yet
const EPHEMERIS_INTERVAL = 5; // s; the sky turns ~0.02° in 5 s

@component
export class GeoSensorManager extends BaseScriptComponent {
  @input
  celestialBodies: CelestialBody[];
  @input
  headObject: SceneObject;
  @input
  @allowUndefined
  @hint('Optional debug marker placed at true north on the horizon')
  northMarker: SceneObject;
  @input
  @hint('Sky sphere radius in cm; keep below the camera far plane')
  skyRadius: number = 50000;
  @input
  @hint('Heading filter weight per sample (0..1); lower = smoother, slower')
  northSmoothing: number = 0.05;
  @input
  debug: boolean = false;

  private locationService: LocationService;
  private observer: Observer | undefined;
  private north: vec3 | undefined;

  onAwake() {
    this.createEvent('OnStartEvent').bind(() => this.start());
    this.createEvent('UpdateEvent').bind(() => this.placeBodies());
  }

  private start() {
    this.locationService = GeoLocation.createLocationService();
    this.locationService.accuracy = GeoLocationAccuracy.Navigation;
    this.locationService.onNorthAlignedOrientationUpdate.add((orientation) =>
      this.updateNorth(GeoLocation.getNorthAlignedHeading(orientation))
    );

    this.repeat(() => {
      this.requestLocation();
      return this.observer ? LOCATION_INTERVAL : LOCATION_RETRY;
    });
    this.repeat(() => {
      this.updateEphemeris();
      return EPHEMERIS_INTERVAL;
    });
  }

  /** Runs fn now, then again after the delay (s) it returns. */
  private repeat(fn: () => number) {
    const event = this.createEvent('DelayedCallbackEvent');
    event.bind(() => event.reset(fn()));
    event.reset(0);
  }

  /** Sample heading and look direction together, then low-pass filter the world-space north. */
  private updateNorth(headingDeg: number) {
    const sample = northFromHeading(this.headObject.getTransform().back, headingDeg);
    if (!sample) return;
    this.north = this.north
      ? vec3.lerp(this.north, sample, this.northSmoothing).normalize()
      : sample;
  }

  private requestLocation() {
    this.locationService.getCurrentPosition(
      (pos) => {
        const firstFix = !this.observer;
        this.observer = new Observer(pos.latitude, pos.longitude, pos.altitude ?? 0);
        if (firstFix) this.updateEphemeris();
      },
      (error) => print('Location error: ' + error)
    );
  }

  private updateEphemeris() {
    if (!this.observer) return;
    const time = MakeTime(new Date());
    for (const b of this.celestialBodies) {
      if (!b || !b.body) continue;
      const equ = Equator(b.body, time, this.observer, true, true);
      const hor = Horizon(time, this.observer, equ.ra, equ.dec, 'normal');
      b.azimuth = hor.azimuth;
      b.altitude = hor.altitude;
      if (this.debug) {
        print(b.body + ': az ' + hor.azimuth.toFixed(2) + ', alt ' + hor.altitude.toFixed(2));
      }
    }
  }

  private placeBodies() {
    if (!this.north) return;
    const head = this.headObject.getTransform().getWorldPosition();
    for (const b of this.celestialBodies) {
      if (b && b.altitude !== undefined) this.place(b.getSceneObject(), b.azimuth, b.altitude, head);
    }
    if (this.northMarker) this.place(this.northMarker, 0, 0, head);
  }

  private place(obj: SceneObject, azDeg: number, altDeg: number, head: vec3) {
    const dir = horizonToWorld(azDeg, altDeg, this.north);
    obj.getTransform().setWorldPosition(head.add(dir.uniformScale(this.skyRadius)));
  }
}
