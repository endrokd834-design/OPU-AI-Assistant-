export class WindField {
  private strength = 0.25;
  private directionDeg = 12;
  private timeSec = 0;

  public windX = 0;
  public windY = 0;

  public setWind(strength: number, directionDeg = 12): void {
    this.strength = Math.max(0, Math.min(1, strength));
    this.directionDeg = directionDeg;
  }

  public getStrength(): number {
    return this.strength;
  }

  public getDirection(): number {
    return this.directionDeg;
  }

  public step(dtSec: number): void {
    this.timeSec += dtSec;
    if (this.strength <= 0.001) {
      this.windX = 0;
      this.windY = 0;
      return;
    }

    // Smooth dual-octave breeze curve
    const gust =
      0.65 +
      0.25 * Math.sin(this.timeSec * 1.1) +
      0.1 * Math.sin(this.timeSec * 2.7 + 1.3);
    const dirRad = (this.directionDeg * Math.PI) / 180;
    const force = this.strength * 280 * gust;
    this.windX = Math.cos(dirRad) * force;
    this.windY = Math.sin(dirRad) * force * 0.35;
  }
}
