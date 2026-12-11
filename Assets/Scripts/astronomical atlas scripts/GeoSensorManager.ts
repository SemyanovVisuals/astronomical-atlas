require('LensStudio:RawLocationModule');
import { Equator, Horizon, MakeTime, Observer } from './astronomy';
import { CelestialBody } from './CelestialBody';
import { horizonToWorld, northFromHeading } from './SkyMath';
import { Issue, StatusDisplay } from './StatusDisplay';

const LOCATION_INTERVAL = 60; // s; 1 km of travel moves planets by ~0.01°
const LOCATION_RETRY = 2;     // s; while there is no fix yet
const EPHEMERIS_INTERVAL = 5; // s; the sky turns ~0.02° in 5 s
const STATUS_INTERVAL = 1;    // s; how often requirements are re-checked
const FIX_TIMEOUT = 30;       // s; after this without a fix, ask the user to go outside
const HEADING_GRACE = 10;     // s; time the compass gets to start after launch
const HEADING_TIMEOUT = 5;    // s; heading updates older than this count as lost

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
  @allowUndefined
  @hint('Panel that tells the user why the sky is not showing')
  status: StatusDisplay;
  @input
  debug: boolean = false;
  @input
  @widget(
    new ComboBoxWidget([
      new ComboBoxItem('None', 'None'),
      new ComboBoxItem('No internet', 'NoInternet'),
      new ComboBoxItem('Location error', 'LocationError'),
      new ComboBoxItem('No fix (shows after 30 s)', 'NoFix'),
      new ComboBoxItem('No heading', 'NoHeading'),
    ])
  )
  @hint('Testing only: forces a failure at its source. Set back to None before shipping.')
  simulate: string = 'None';

  private locationService: LocationService;
  private observer: Observer | undefined;
  private north: vec3 | undefined;
  private startTime = 0;
  private lastHeadingTime = -Infinity;
  private locationFailed = false;

  onAwake() {
    this.createEvent('OnStartEvent').bind(() => this.start());
    this.createEvent('UpdateEvent').bind(() => this.placeBodies());
  }

  private start() {
    this.startTime = getTime();
    if (this.simulate !== 'None') print('GeoSensorManager: SIMULATING "' + this.simulate + '"');
    // Hidden until first placed (needs a location fix, ephemeris and a heading). Done here, not in
    // onAwake, so every CelestialBody has already run its own onAwake and resolved its body.
    for (const b of this.celestialBodies) if (b) b.getSceneObject().enabled = false;
    if (this.northMarker) this.northMarker.enabled = false;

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
    if (this.status) {
      this.repeat(() => {
        this.checkRequirements();
        return STATUS_INTERVAL;
      });
    }
  }

  /**
   * Location problems only block until the first fix: after that the last fix stays valid
   * (moving 1 km shifts planets ~0.01°), so losing internet later is harmless.
   */
  private checkRequirements() {
    const now = getTime();
    const elapsed = now - this.startTime;
    const noFix = !this.observer;
    const online =
      this.simulate !== 'NoInternet' && global.deviceInfoSystem.isInternetAvailable();
    this.status.set(Issue.NoInternet, noFix && !online);
    this.status.set(Issue.LocationError, noFix && this.locationFailed);
    this.status.set(Issue.NoFix, noFix && elapsed > FIX_TIMEOUT);
    this.status.set(Issue.Searching, noFix);
    this.status.set(
      Issue.NoHeading,
      elapsed > HEADING_GRACE && now - this.lastHeadingTime > HEADING_TIMEOUT
    );
  }

  /** Runs fn now, then again after the delay (s) it returns. */
  private repeat(fn: () => number) {
    const event = this.createEvent('DelayedCallbackEvent');
    event.bind(() => event.reset(fn()));
    event.reset(0);
  }

  /** Sample heading and look direction together, then low-pass filter the world-space north. */
  private updateNorth(headingDeg: number) {
    if (this.simulate === 'NoHeading') return;
    this.lastHeadingTime = getTime();
    const sample = northFromHeading(this.headObject.getTransform().back, headingDeg);
    if (!sample) return;
    this.north = this.north
      ? vec3.lerp(this.north, sample, this.northSmoothing).normalize()
      : sample;
  }

  private requestLocation() {
    if (this.simulate === 'LocationError') {
      this.locationFailed = true;
      return;
    }
    this.locationService.getCurrentPosition(
      (pos) => {
        // Without internet or a signal there is no fix: drop it, as a real failure would.
        if (this.simulate === 'NoInternet' || this.simulate === 'NoFix') return;
        const firstFix = !this.observer;
        this.locationFailed = false;
        this.observer = new Observer(pos.latitude, pos.longitude, pos.altitude ?? 0);
        if (firstFix) this.updateEphemeris();
      },
      (error) => {
        this.locationFailed = true;
        print('Location error: ' + error);
      }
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
    if (!obj.enabled) obj.enabled = true; // after positioning, so it never flashes at its editor spot
  }
}
