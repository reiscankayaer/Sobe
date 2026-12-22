import type { ErrorCode } from '@lasertag/shared';

/** Oyuncuya kod olarak dönen, beklenen kural ihlali. */
export class GameError extends Error {
  readonly code: ErrorCode;
  constructor(code: ErrorCode) {
    super(code);
    this.code = code;
  }
}
