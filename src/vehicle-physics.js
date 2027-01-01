// Small deterministic vehicle-impact rules shared with unit tests.
const MIN_IMPACT_SPEED = 3;
const MAX_IMPACT_DAMAGE = 8;

export function collisionDamageForSpeed(speed, pedestrianYielded = false) {
  if (pedestrianYielded) return 0;
  const impactSpeed = Math.abs(Number(speed));
  if (!Number.isFinite(impactSpeed) || impactSpeed <= MIN_IMPACT_SPEED) return 0;
  return Math.min(MAX_IMPACT_DAMAGE, (impactSpeed - MIN_IMPACT_SPEED) * 0.35 + 1.5);
}
