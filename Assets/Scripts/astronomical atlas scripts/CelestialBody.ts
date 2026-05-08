@component
export class CelestialBody extends BaseScriptComponent {

    @input
    camera: SceneObject;

    onAwake() {
        print("Celestial body " + this.sceneObject.name + " was created.");
    }

    public updatePosition(
        azimuthDeg: number,
        altitudeDeg: number,
        headPos: vec3,
        vNorth: vec3
        ) {
        const SKY_RADIUS = 50000;

        // Global up / zenith direction in Lens Studio
        const up = new vec3(0, 1, 0);

        // Make sure north is horizontal and normalized
        const northHorizontal = new vec3(vNorth.x, 0, vNorth.z);

        if (northHorizontal.length < 0.0001) {
            return;
        }

        const north = northHorizontal.normalize();

        // Azimuth:
        const azimuthRad = azimuthDeg * Math.PI / 180.0;

        const cAz = Math.cos(azimuthRad);
        const sAz = Math.sin(azimuthRad);

        // Rotate north around global Y on the XZ plane
        const horizontalDir = new vec3(
            north.x * cAz - north.z * sAz,
            0,
            north.x * sAz + north.z * cAz
        ).normalize();

        // Altitude:
        // altitude = 0   -> horizon
        // altitude = 90  -> straight up
        // altitude = -90 -> straight down
        const altitudeRad = altitudeDeg * Math.PI / 180.0;

        const cAlt = Math.cos(altitudeRad);
        const sAlt = Math.sin(altitudeRad);

        // Tilt from horizon toward zenith
        const skyDir = new vec3(
            horizontalDir.x * cAlt + up.x * sAlt,
            horizontalDir.y * cAlt + up.y * sAlt,
            horizontalDir.z * cAlt + up.z * sAlt
        ).normalize();

        const worldPosition = headPos.add(
            skyDir.uniformScale(SKY_RADIUS)
        );

        this.getSceneObject().getTransform().setWorldPosition(worldPosition);
        }
}
