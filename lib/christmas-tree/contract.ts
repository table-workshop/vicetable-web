/** Light scenes exposed by the floating tree. */
export type TreeLightMode = 'warm' | 'wave' | 'vintage' | 'off';

/** Commands accepted by one initialized tree renderer. */
export interface ChristmasTreeController {
  setMode: (mode: TreeLightMode) => void;
  burstStar: () => void;
  dispose: () => void;
}
