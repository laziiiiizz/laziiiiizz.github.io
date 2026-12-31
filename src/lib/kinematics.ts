// Port of kinematics.py in Syracuse-Surveillance-Lab
const MAX_GROUND_SPEED_MPS = 400;
const POSITION_ERROR_M = 92.6;

export interface JumpVerdict {
  readonly allowedM: number;
  readonly impliedMps: number;
  readonly plausible: boolean;
}

/** Furthest it could have moved: top speed, plus the error at both ends. */
export function checkStep(distanceM: number, gapS: number): JumpVerdict {
  if (gapS <= 0) throw new RangeError('The gap between reports must be above zero');
  const allowedM = MAX_GROUND_SPEED_MPS * gapS + 2 * POSITION_ERROR_M;
  return { allowedM, impliedMps: distanceM / gapS, plausible: distanceM <= allowedM };
}

const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** The verdict and its arithmetic in words. */
export function stepText(distanceM: number, gapS: number): { verdict: string; working: string } {
  const { allowedM, impliedMps, plausible } = checkStep(distanceM, gapS);
  return {
    verdict: plausible ? 'Believable' : 'Flagged: too far, too soon',
    working: `${whole.format(distanceM)} m in ${gapS} s is ${whole.format(impliedMps)} m/s. The limit is ${MAX_GROUND_SPEED_MPS} × ${gapS} + 2 × ${POSITION_ERROR_M} = ${whole.format(allowedM)} m.`,
  };
}
