// Dynamic feature overlays should only appear during active gameplay.
export function featureHudVisible(playing, captureMode = false) {
  return Boolean(playing) && !Boolean(captureMode);
}
