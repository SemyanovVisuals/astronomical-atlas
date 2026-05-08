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
  private vNorthNorm: vec3;

  private headingDeg: number | undefined;

  private sunAzimuth: number | undefined;
  private sunAltitude: number | undefined;
  private mercuryAzimuth: number | undefined;
  private mercuryAltitude: number | undefined;
  private venusAzimuth: number | undefined;
  private venusAltitude: number | undefined;
  private marsAzimuth: number | undefined;
  private marsAltitude: number | undefined;
  private jupiterAzimuth: number | undefined;
  private jupiterAltitude: number | undefined;
  private saturnAzimuth: number | undefined;
  private saturnAltitude: number | undefined;
  private uranusAzimuth: number | undefined;
  private uranusAltitude: number | undefined;
  private neptuneAzimuth: number | undefined;
  private neptuneAltitude: number | undefined;
  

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
      this.repeatUpdateSky.reset(2.0); // recompute sky every 10 sec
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
          // print(this.headingDeg);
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

    const mercuryEqu = Equator(Body.Mercury, time, observer, true, true);
    const mercuryHor = Horizon(time, observer, mercuryEqu.ra, mercuryEqu.dec, 'normal');
    
    const venusEqu = Equator(Body.Venus, time, observer, true, true);
    const venusHor = Horizon(time, observer, venusEqu.ra, venusEqu.dec, 'normal');
    
    const marsEqu = Equator(Body.Mars, time, observer, true, true);
    const marsHor = Horizon(time, observer, marsEqu.ra, marsEqu.dec, 'normal');
    
    const jupiterEqu = Equator(Body.Jupiter, time, observer, true, true);
    const jupiterHor = Horizon(time, observer, jupiterEqu.ra, jupiterEqu.dec, 'normal');

    const saturnEqu = Equator(Body.Saturn, time, observer, true, true);
    const saturnHor = Horizon(time, observer, saturnEqu.ra, saturnEqu.dec, 'normal');

    const uranusEqu = Equator(Body.Uranus, time, observer, true, true);
    const uranusHor = Horizon(time, observer, uranusEqu.ra, uranusEqu.dec, 'normal');

    const neptuneEqu = Equator(Body.Neptune, time, observer, true, true);
    const neptuneHor = Horizon(time, observer, neptuneEqu.ra, neptuneEqu.dec, 'normal');

    this.sunAzimuth = sunHor.azimuth;
    this.sunAltitude = sunHor.altitude;

    this.mercuryAzimuth = mercuryHor.azimuth;
    this.mercuryAltitude = mercuryHor.altitude;

    this.venusAzimuth = venusHor.azimuth;
    this.venusAltitude = venusHor.altitude;

    this.marsAzimuth = marsHor.azimuth;
    this.marsAltitude = marsHor.altitude;

    this.jupiterAzimuth = jupiterHor.azimuth;
    this.jupiterAltitude = jupiterHor.altitude;

    this.saturnAzimuth = saturnHor.azimuth;
    this.saturnAltitude = saturnHor.altitude;

    this.uranusAzimuth = uranusHor.azimuth;
    this.uranusAltitude = uranusHor.altitude;

    this.neptuneAzimuth = neptuneHor.azimuth;
    this.neptuneAltitude = neptuneHor.altitude;

    print('Sun azimuth: ' + this.sunAzimuth.toFixed(3));
    print('Sun altitude: ' + this.sunAltitude.toFixed(3));

    print('Mercury azimuth: ' + this.mercuryAzimuth.toFixed(3));
    print('Mercury altitude: ' + this.mercuryAltitude.toFixed(3));

    print('Venus azimuth: ' + this.venusAzimuth.toFixed(3));
    print('Venus altitude: ' + this.venusAltitude.toFixed(3));

    print('Mars azimuth: ' + this.marsAzimuth.toFixed(3));
    print('Mars altitude: ' + this.marsAltitude.toFixed(3));

    print('Jupiter azimuth: ' + this.jupiterAzimuth.toFixed(3));
    print('Jupiter altitude: ' + this.jupiterAltitude.toFixed(3));

    print('Saturn azimuth: ' + this.saturnAzimuth.toFixed(3));
    print('Saturn altitude: ' + this.saturnAltitude.toFixed(3));

    print('Uranus azimuth: ' + this.uranusAzimuth.toFixed(3));
    print('Uranus altitude: ' + this.uranusAltitude.toFixed(3));

    print('Neptune azimuth: ' + this.neptuneAzimuth.toFixed(3));
    print('Neptune altitude: ' + this.neptuneAltitude.toFixed(3));

    this.celestialBodies[0].updatePosition(this.sunAzimuth, this.sunAltitude, this.headObject.getTransform().getWorldPosition(), this.vNorthNorm);
    this.celestialBodies[1].updatePosition(this.mercuryAzimuth, this.mercuryAltitude, this.headObject.getTransform().getWorldPosition(), this.vNorthNorm);
    this.celestialBodies[2].updatePosition(this.venusAzimuth, this.venusAltitude, this.headObject.getTransform().getWorldPosition(), this.vNorthNorm);
    this.celestialBodies[3].updatePosition(this.marsAzimuth, this.marsAltitude, this.headObject.getTransform().getWorldPosition(), this.vNorthNorm);
    this.celestialBodies[4].updatePosition(this.jupiterAzimuth, this.jupiterAltitude, this.headObject.getTransform().getWorldPosition(), this.vNorthNorm);
    this.celestialBodies[5].updatePosition(this.saturnAzimuth, this.saturnAltitude, this.headObject.getTransform().getWorldPosition(), this.vNorthNorm);
    this.celestialBodies[6].updatePosition(this.uranusAzimuth, this.uranusAltitude, this.headObject.getTransform().getWorldPosition(), this.vNorthNorm);
    this.celestialBodies[7].updatePosition(this.neptuneAzimuth, this.neptuneAltitude, this.headObject.getTransform().getWorldPosition(), this.vNorthNorm);

    // for (var obj of this.celestialBodies) {
    //   obj.updatePosition(this.sunAzimuth, this.sunAltitude, this.headObject.getTransform().getWorldPosition(), this.vNorthNorm);
    // }
  }

  // Every 1 sec
  private updateTestPlanetNorthPosition() {
    const vLook = this.headObject.getTransform().back;

    // Project onto XZ plane
    const vProjected = new vec3(vLook.x, 0, vLook.z);

    const alphaRad = -this.headingDeg * Math.PI / 180.0;

    const c = Math.cos(alphaRad);
    const s = Math.sin(alphaRad);

    // Counterclockwise rotation on XZ plane, viewed from above +Y
    const vNorth = new vec3(
      vProjected.x * c - vProjected.z * s,
      vProjected.y,
      vProjected.x * s + vProjected.z * c
    );

    // const vNorthNormalized = vNorth.normalize();
    this.vNorthNorm = vNorth.normalize();

    this.targetPosition = this.headObject.getTransform().getWorldPosition().add(
      this.vNorthNorm.uniformScale(this.SKY_RADIUS)
    );

    if (this.targetPosition) {
        this.testPlanet.getTransform().setWorldPosition(this.targetPosition);
    }
  }
}