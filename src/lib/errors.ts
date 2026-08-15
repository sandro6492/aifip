/**
 * Expected, user-facing errors.
 *
 * Kept in a dependency-free module so both the API error handler and the game
 * services can import it without creating a cycle.
 */

/** A game rule was violated (bet limits, disabled game, wrong turn…). Maps to 400. */
export class GameError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GameError';
  }
}

/** The user does not have enough coins for this action. Maps to 402. */
export class InsufficientFundsError extends Error {
  constructor() {
    super('Insufficient coin balance');
    this.name = 'InsufficientFundsError';
  }
}
