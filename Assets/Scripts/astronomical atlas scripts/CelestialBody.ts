@component
export class CelestialBody extends BaseScriptComponent {

    @input
    camera: SceneObject;

    onAwake() {
        print("Celestial body " + this.sceneObject.name + " was created.");
    }

    public updatePosition(azimuthDeg: number, altitudeDeg: number, headingDeg: number) {
        print("Celestial body " + this.sceneObject.name + "'s position is updated.");

        const A = azimuthDeg * Math.PI / 180;
        const h = altitudeDeg * Math.PI / 180;
        const heading = headingDeg * Math.PI / 180;
        const R = 200;

        const U = vec3.up();

        // Get the user's current horizontal forward direction
        const camTransform = this.camera.getTransform();
        let F0 = camTransform.forward.normalize(); // use .forward or .back depending on your setup

        // remove vertical component so forward is horizontal
        F0 = F0.sub(U.uniformScale(F0.dot(U))).normalize();

        // horizontal right direction
        const R0 = F0.cross(U).normalize().uniformScale(-1); 
        // if east/west is flipped, remove .uniformScale(-1)

        // true north direction in world space
        const N = F0.uniformScale(Math.cos(heading))
            .add(R0.uniformScale(Math.sin(heading)))
            .normalize();

        // east direction
        const E = U.cross(N).normalize();

        // Sun direction: azimuth measured from North, altitude from horizon
        const dir = N.uniformScale(Math.cos(h) * Math.cos(A))
            .add(E.uniformScale(Math.cos(h) * Math.sin(A)))
            .add(U.uniformScale(Math.sin(h)))
            .normalize();

        const pos = dir.uniformScale(R);
        this.getTransform().setWorldPosition(pos);
        // switch (this.sceneObject.name) {
        //     case "Sun":
        //         print("UPDATE SUN");
        //         break;
        //     case "Moon":
        //         print("UPDATE MOON");
        //         break;
        //     default:
        //         print("BODY TYPE NOT IDENTIFIED");
        //         break;
        // }
    }
}
