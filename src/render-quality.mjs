export function renderScale(quality, studio, width, height, dpr = 1, adaptive = 1) {
  const pixels = Math.max(1, width * height);
  const target = quality === 'low' ? 1 : studio ? Math.max(1.35, dpr) : Math.max(1, dpr);
  const budget = quality === 'low' ? 1350000 : studio ? 6500000 : quality === 'high' ? 8500000 : 4800000;
  const ratio = Math.min(2, target, Math.sqrt(budget / pixels));
  return Math.max(.5, ratio * (quality === 'auto' && !studio ? adaptive : 1));
}

// Change the 3D resolution only after a sustained slowdown. Controls and HTML
// keep their native timing and resolution. Use longer windows to restore detail.
export class FrameBudget {
  scale = 1;
  elapsed = 0;
  frames = 0;
  fastWindows = 0;

  sample(seconds) {
    if (!(seconds > 0 && seconds < .5)) return false;
    this.elapsed += seconds;
    this.frames++;
    if (this.elapsed < .85 || this.frames < 10) return false;
    const average = this.elapsed / this.frames;
    this.elapsed = this.frames = 0;
    const before = this.scale;
    if (average > .0205) {
      this.fastWindows = 0;
      this.scale = Math.max(.88, this.scale - .06);
    } else if (average < .018) {
      if (++this.fastWindows >= 8) {
        this.scale = Math.min(1, this.scale + .06);
        this.fastWindows = 0;
      }
    } else {
      this.fastWindows = 0;
    }
    return this.scale !== before;
  }
}
