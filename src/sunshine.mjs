export function createSunshine(renderer, scene, camera) {
  // Render directly to the antialiased canvas. Three applies tone mapping and
  // sRGB conversion here, and the compositor grades only the finished canvas.
  return {
    render() { renderer.render(scene, camera); },
    mode(studio) {
      renderer.domElement.style.filter = studio
        ? 'saturate(1.07) contrast(1.025)'
        : 'saturate(1.17) contrast(1.025)';
    }
  };
}
