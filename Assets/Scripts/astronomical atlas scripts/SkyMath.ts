const DEG = Math.PI / 180;
const UP = vec3.up();

/**
 * Horizontal world-space north, from the head's look direction and its compass heading
 * (degrees, clockwise from north). Returns null when no reliable estimate is possible.
 */
export function northFromHeading(look: vec3, headingDeg: number): vec3 | null {
  const h = new vec3(look.x, 0, look.z);
  if (!isFinite(headingDeg) || h.length < 0.3) return null; // steep pitch: heading unreliable

  // Rotate the look direction counter-clockwise (seen from above) by the heading.
  const c = Math.cos(headingDeg * DEG);
  const s = Math.sin(headingDeg * DEG);
  return new vec3(h.x * c + h.z * s, 0, -h.x * s + h.z * c).normalize();
}

/**
 * Gaussian focus weight in [0, 1]: 1 at the cone centre, 0 outside it. Sigma is a third of the
 * radius, so the weight has faded to ~1% at the edge and bodies don't pop when crossing it.
 */
export function coneWeight(angleDeg: number, radiusDeg: number): number {
  if (angleDeg >= radiusDeg) return 0;
  const t = angleDeg / radiusDeg;
  return Math.exp(-4.5 * t * t);
}

/**
 * Unit world direction for horizontal coordinates:
 * azimuth clockwise from north (90 = east), altitude above the horizon.
 */
export function horizonToWorld(azDeg: number, altDeg: number, north: vec3): vec3 {
  const az = azDeg * DEG;
  const alt = altDeg * DEG;
  const east = north.cross(UP); // north (0,0,-1) -> east (1,0,0)
  return north.uniformScale(Math.cos(alt) * Math.cos(az))
    .add(east.uniformScale(Math.cos(alt) * Math.sin(az)))
    .add(UP.uniformScale(Math.sin(alt)));
}
