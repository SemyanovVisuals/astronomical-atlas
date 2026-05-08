require('LensStudio:RawLocationModule');
import {
  Body,
  Observer,
  Equator,
  Horizon,
} from './astronomy';
import {CelestialBody} from './CelestialBody'
import {Compass} from './Compass'
import {MathUtils} from './MathUtils'

@component
export class GeoSensorManager extends BaseScriptComponent {

  @input
  celestialBodies: CelestialBody[];
  @input
  compass: Compass;
  @input
  headObject: SceneObject;
  @input
  testPlanet: SceneObject;

  private latitude: number | undefined;
  private longitude: number | undefined;
  private altitude: number | undefined;
  private horizontalAccuracy: number | undefined;
  private verticalAccuracy: number | undefined;
  private timestamp: Date | undefined;
  private targetPosition: vec3;

  private headingDeg: number | undefined;
  private sunAzimuth: number | undefined;
  private sunAltitude: number | undefined;

  private repeatUpdateUserLocation: DelayedCallbackEvent;
  private repeatUpdateSky: DelayedCallbackEvent;
  private repeatUpdateTestPlanet: DelayedCallbackEvent;
  private locationService: LocationService;
  private isLocationRequestInFlight: boolean = false;

  private SKY_RADIUS = 50000; // about 500 m

  onAwake() {
    this.repeatUpdateUserLocation = this.createEvent('DelayedCallbackEvent');
    this.repeatUpdateSky = this.createEvent('DelayedCallbackEvent');
    this.repeatUpdateTestPlanet = this.createEvent('DelayedCallbackEvent');

    this.repeatUpdateUserLocation.bind(() => {
      this.requestLocation();
    });

    this.repeatUpdateSky.bind(() => {
      this.updateSky();
      this.repeatUpdateSky.reset(10.0); // recompute sky every 10 sec
    });

    this.createEvent('OnStartEvent').bind(() => {
      this.initializeLocationAndHeading();
    });

    this.repeatUpdateTestPlanet.bind(() => {
      this.updateTestPlanetNorthPosition();
      this.repeatUpdateTestPlanet.reset(1.0); // every 2 seconds
    });
  }

  // headingDeg updates whenever orientation sensor updates
  private initializeLocationAndHeading() {
    this.locationService = GeoLocation.createLocationService();
    this.locationService.accuracy = GeoLocationAccuracy.Navigation;

    this.locationService.onNorthAlignedOrientationUpdate.add(
      (northAlignedOrientation) => {
          this.headingDeg = GeoLocation.getNorthAlignedHeading(northAlignedOrientation);
          print(this.headingDeg);
        }
      );

    this.repeatUpdateUserLocation.reset(0.0);
    this.repeatUpdateSky.reset(0.0);
    this.repeatUpdateTestPlanet.reset(0.0);
  }

  private requestLocation() {
    if (!this.locationService) {
      print('Location service not initialized.');
      this.repeatUpdateUserLocation.reset(1.0);
      return;
    }

    if (this.isLocationRequestInFlight) {
      this.repeatUpdateUserLocation.reset(1.0);
      return;
    }

    this.isLocationRequestInFlight = true;

    this.locationService.getCurrentPosition(
      (geoPosition) => {
        this.isLocationRequestInFlight = false;

        const newTimestamp = new Date(geoPosition.timestamp);

        const isNewFix =
          this.timestamp === undefined ||
          this.timestamp.getTime() !== newTimestamp.getTime();

        if (isNewFix) {
          this.latitude = geoPosition.latitude;
          this.longitude = geoPosition.longitude;
          this.altitude = geoPosition.altitude;
          this.horizontalAccuracy = geoPosition.horizontalAccuracy;
          this.verticalAccuracy = geoPosition.verticalAccuracy;
          this.timestamp = newTimestamp;
        }

        this.repeatUpdateUserLocation.reset(1.0);
      },
      (error) => {
        this.isLocationRequestInFlight = false;
        print('Location error: ' + error);
        this.repeatUpdateUserLocation.reset(1.0);
      }
    );
  }

  private updateSky() {
    if (
      this.latitude === undefined ||
      this.longitude === undefined
    ) {
      return;
    }

    // TODO: Observer, Equator, Horizon -- manage how often to create new
    const observer = new Observer(
      this.latitude,
      this.longitude,
      this.altitude ?? 0
    );

    const time = new Date();

    const sunEqu = Equator(Body.Sun, time, observer, true, true);
    const sunHor = Horizon(time, observer, sunEqu.ra, sunEqu.dec, 'normal');

    this.sunAzimuth = sunHor.azimuth;
    this.sunAltitude = sunHor.altitude;

    print('Sun azimuth: ' + this.sunAzimuth.toFixed(3));
    print('Sun altitude: ' + this.sunAltitude.toFixed(3));

    for (var obj of this.celestialBodies) {
      obj.updatePosition(this.sunAzimuth, this.sunAltitude, this.headingDeg);
    }
  }

  // Every 1 sec
  private updateTestPlanetNorthPosition() {
    const vLook = this.headObject.getTransform().back;
    print("vLook: " + vLook.toString())

    // Project onto XZ plane
    const vProjected = new vec3(vLook.x, 0, vLook.z);
    print("vProjected: " + vProjected.toString())

    const headingRad = -this.headingDeg * Math.PI / 180.0;

    const c = Math.cos(headingRad);
    const s = Math.sin(headingRad);

    // Counterclockwise rotation on XZ plane, viewed from above +Y
    const vNorth = new vec3(
      vProjected.x * c - vProjected.z * s,
      vProjected.y,
      vProjected.x * s + vProjected.z * c
    );

    print("vNorth: " + vNorth.toString())

    // const vNorthNormalized = vNorth.normalize();
    const vNorthNorm = vNorth.normalize();

    this.targetPosition = this.headObject.getTransform().getWorldPosition().add(
      vNorthNorm.uniformScale(this.SKY_RADIUS)
    );

    if (this.targetPosition) {
        this.testPlanet.getTransform().setWorldPosition(this.targetPosition);
    }
  }
}