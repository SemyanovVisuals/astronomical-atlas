require('LensStudio:RawLocationModule');
import {
  Body,
  Observer,
  Equator,
  Horizon,
} from './astronomy';

@component
export class CompassManager extends BaseScriptComponent {
  latitude: number | undefined;
  longitude: number | undefined;
  altitude: number | undefined;
  horizontalAccuracy: number | undefined;
  verticalAccuracy: number | undefined;
  timestamp: Date | undefined;
  locationSource: string | undefined;

  private repeatUpdateUserLocation: DelayedCallbackEvent;
  private locationService: LocationService;

  onAwake() {
    this.repeatUpdateUserLocation = this.createEvent('DelayedCallbackEvent');
    this.repeatUpdateUserLocation.bind(() => {
      if (!this.locationService) {
        print('Location service not initialized.');
        return;
      }

      this.locationService.getCurrentPosition(
        (geoPosition) => {
          // Print immediately when callback fires
          print('Location callback received');
          print('lat: ' + geoPosition.latitude);
          print('long: ' + geoPosition.longitude);

          const newTimestamp = new Date(geoPosition.timestamp);

          // Update stored values
          if (
            this.timestamp === undefined ||
            this.timestamp.getTime() !== newTimestamp.getTime()
          ) {
            this.latitude = geoPosition.latitude;
            this.longitude = geoPosition.longitude;
            this.horizontalAccuracy = geoPosition.horizontalAccuracy;
            this.verticalAccuracy = geoPosition.verticalAccuracy;

            if (
              geoPosition.altitude !== undefined &&
              geoPosition.altitude !== null &&
              geoPosition.altitude !== 0
            ) {
              this.altitude = geoPosition.altitude;
              print('altitude: ' + this.altitude);
            }

            this.timestamp = newTimestamp;
          }
        },
        (error) => {
          print('Location error: ' + error);
        }
      );

      // Request next update in 1 second
      this.repeatUpdateUserLocation.reset(1.0);
    });

    this.createEvent('OnStartEvent').bind(() => {
      this.createAndLogLocationAndHeading();
    });
  }

  createAndLogLocationAndHeading() {
    // Create location handler
    this.locationService = GeoLocation.createLocationService();

    // Set the accuracy
    this.locationService.accuracy = GeoLocationAccuracy.Navigation;

    // Acquire heading orientation updates
    const onOrientationUpdate = (northAlignedOrientation) => {
      const heading =
        GeoLocation.getNorthAlignedHeading(northAlignedOrientation);
      print('Heading orientation: ' + heading.toFixed(3));

      const rotation = (heading * Math.PI) / 180;
      // print('Screen transform rotation: ' + quat.fromEulerAngles(0, 0, rotation));
    };

    this.locationService.onNorthAlignedOrientationUpdate.add(
      onOrientationUpdate
    );

    // Request first location immediately
    this.repeatUpdateUserLocation.reset(0.0);
  }

  onUpdate() {
    print("test")
  }
}