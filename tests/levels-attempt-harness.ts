// One flight and one room played into a `DeepRun` (`runOfAttempt`), through the one outcome builder and the one
// report builder, the way the game files every shift (`Game.toDeepReport`).
import type { AbductResult, FlightResult } from '../src/contracts';
import { LEVELS } from '../src/levels/levels';
import { applyDeepRun, type RunOutcome } from '../src/levels/progress';
import { runOfAttempt } from '../src/levels/run';
import type { LevelId, SaveData } from '../src/levels/save';
import { deepReport, type ReportModel } from '../src/ui/report';

export function applyAttempt(save: SaveData, levelId: LevelId, abduct: AbductResult, flight: FlightResult, rng?: () => number): RunOutcome {
  const i = LEVELS.findIndex((l) => l.id === levelId);
  return applyDeepRun(save, levelId, runOfAttempt(LEVELS[i]!, i, abduct, flight).summary(), rng);
}

export function attemptReport(levelIndex: number, abduct: AbductResult, flight: FlightResult, outcome: RunOutcome): ReportModel {
  return deepReport(runOfAttempt(LEVELS[levelIndex]!, levelIndex, abduct, flight), outcome);
}
