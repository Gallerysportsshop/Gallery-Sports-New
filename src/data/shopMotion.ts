export const RESTING_TAG_ANGLES = [-3, 2.5, -2.5] as const;
const SWAY_GAIN_FACTORS = [1.0, -0.85, 1.15] as const;

export const MAX_SCROLL_SWING_DEG = 16;

/**
 * Returns the subtle resting tilt angle (in degrees) for a product card's hanging price tag.
 */
export function computeRestingTagAngle(cardIndex: number): number {
  const safeIndex = Math.abs(Math.floor(cardIndex));
  return RESTING_TAG_ANGLES[safeIndex % RESTING_TAG_ANGLES.length];
}

/**
 * Computes the physical pendulum swing angle (in degrees) driven by scroll velocity (px/s).
 * Scroll inertia tilts adjacent tags with subtle alternating responsiveness and clamps safely
 * so fast flick scrolls look lively without spinning tags upside down.
 */
export function computeScrollTagSwing(
  scrollVelocityPxPerSec: number,
  cardIndex: number,
  reducedMotion = false
): number {
  if (reducedMotion || !Number.isFinite(scrollVelocityPxPerSec)) {
    return 0;
  }
  const safeIndex = Math.abs(Math.floor(cardIndex));
  const factor = SWAY_GAIN_FACTORS[safeIndex % SWAY_GAIN_FACTORS.length];
  const rawAngle = (scrollVelocityPxPerSec / 95) * factor;
  return Math.max(-MAX_SCROLL_SWING_DEG, Math.min(MAX_SCROLL_SWING_DEG, rawAngle));
}

/**
 * Computes the target hover swing angle (resting angle plus subtle directional kick)
 * and initial entrance dangle angle before settling to rest.
 */
export function computeHoverTagAngle(
  restingAngle: number,
  isHovered: boolean,
  reducedMotion = false
): number {
  if (reducedMotion || !isHovered) {
    return restingAngle;
  }
  const kick = restingAngle >= 0 ? 10 : -10;
  return restingAngle + kick;
}

export function computeEntranceDangleAngle(
  restingAngle: number,
  cardIndex: number,
  reducedMotion = false
): number {
  if (reducedMotion) {
    return restingAngle;
  }
  const safeIndex = Math.abs(Math.floor(cardIndex));
  return restingAngle + (safeIndex % 2 === 0 ? -13 : 13);
}
