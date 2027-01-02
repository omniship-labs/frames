import { useThree } from '@react-three/fiber';

/** How much of the view the buttons above and below it cover. */
export function useClear() {
  const css = getComputedStyle(useThree((s) => s.gl.domElement));
  useThree((s) => s.size); // it differs with the size of the screen
  return ['--top', '--low'].map((v) => parseFloat(css.getPropertyValue(v)) || 0);
}
