import confetti from 'canvas-confetti';

/** Celebration effects for wins. Scaled by how big the win was. */
export function fireConfetti(intensity: 'small' | 'medium' | 'large' = 'medium') {
  const counts = { small: 45, medium: 110, large: 220 };
  const count = counts[intensity];

  confetti({
    particleCount: count,
    spread: intensity === 'large' ? 120 : 70,
    origin: { y: 0.62 },
    colors: ['#22d3ee', '#a855f7', '#ec4899', '#f59e0b', '#22c55e'],
    scalar: intensity === 'large' ? 1.2 : 1,
  });

  if (intensity === 'large') {
    // Side cannons for jackpot-level wins.
    setTimeout(() => {
      confetti({ particleCount: 80, angle: 60, spread: 60, origin: { x: 0, y: 0.7 } });
      confetti({ particleCount: 80, angle: 120, spread: 60, origin: { x: 1, y: 0.7 } });
    }, 200);
  }
}

/** Pick an intensity from the multiplier achieved. */
export function confettiForMultiplier(multiplier: number) {
  if (multiplier >= 10) return fireConfetti('large');
  if (multiplier >= 3) return fireConfetti('medium');
  return fireConfetti('small');
}
