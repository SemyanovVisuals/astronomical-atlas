require('LensStudio:RawLocationModule');
import {
  Body,
  Observer,
  Equator,
  Horizon,
} from './astronomy';

@component
export class GeoSensorManager extends BaseScriptComponent {
  latitude: number | undefined;
  longitude: number | undefined;
  altitude: number | undefined;
  horizontalAccuracy: number | undefined;
  verticalAccuracy: number | undefined;
  timestamp: Date | undefined;
  locationSource: string | undefined;

  private repeatUpdateUserLocation: DelayedCallbackEvent;
  private locationService: LocationService;

  private logSunHorizontalPosition() {
    if (
      this.latitude === undefined ||
      this.longitude === undefined ||
      this.timestamp === undefined
    ) {
      print('Sun calc skipped: location/time not ready.');
      return;
    }

    const observer = new Observer(
      this.latitude,
      this.longitude,
      this.altitude ?? 0 // meters
    );

    const time = this.timestamp;

    // Step 1: get Sun RA/Dec for this observer and time
    const sunEqu = Equator(
      Body.Sun,
      time,
      observer,
      true,  // ofdate=true: needed before Horizon
      true   // aberration=true
    );

    // Step 2: convert RA/Dec -> azimuth/altitude
    const sunHor = Horizon(
      time,
      observer,
      sunEqu.ra,
      sunEqu.dec,
      'normal' // optional atmospheric refraction
    );

    print('Sun azimuth: ' + sunHor.azimuth.toFixed(3));
    print('Sun altitude: ' + sunHor.altitude.toFixed(3));
  }

  onAwake() {
    this.repeatUpdateUserLocation = this.createEvent('DelayedCallbackEvent');
    this.repeatUpdateUserLocation.bind(() => {
      if (!this.locationService) {
        print('Location service not initialized.');
        return;
      }

      this.locationService.getCurrentPosition(
        (geoPosition) => {
          print('Location callback received');
          print('lat: ' + geoPosition.latitude);
          print('long: ' + geoPosition.longitude);
          print('alt: ' + geoPosition.altitude);

          const newTimestamp = new Date(geoPosition.timestamp);

          if (
            this.timestamp === undefined ||
            this.timestamp.getTime() !== newTimestamp.getTime()
          ) {
            this.latitude = geoPosition.latitude;
            this.longitude = geoPosition.longitude;
            this.altitude = geoPosition.altitude;
            this.horizontalAccuracy = geoPosition.horizontalAccuracy;
            this.verticalAccuracy = geoPosition.verticalAccuracy;
            this.timestamp = newTimestamp;

            this.logSunHorizontalPosition();
          }
        },
        (error) => {
          print('Location error: ' + error);
        }
      );

      this.repeatUpdateUserLocation.reset(1.0);
    });

    this.createEvent('OnStartEvent').bind(() => {
      this.createAndLogLocationAndHeading();
    });
  }

  createAndLogLocationAndHeading() {
    this.locationService = GeoLocation.createLocationService();
    this.locationService.accuracy = GeoLocationAccuracy.Navigation;

    const onOrientationUpdate = (northAlignedOrientation) => {
      const heading =
        GeoLocation.getNorthAlignedHeading(northAlignedOrientation);
      print('Heading orientation: ' + heading.toFixed(3));
    };

    this.locationService.onNorthAlignedOrientationUpdate.add(
      onOrientationUpdate
    );

    this.repeatUpdateUserLocation.reset(0.0);
  }
}