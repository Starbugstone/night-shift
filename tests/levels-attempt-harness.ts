// One flight and one room (the L1/L2 scenes until docs/ENGINE-MERGE.md F6) through the one outcome builder and the one
// report builder, the way `Game.toReport` files it.
import type { AbductResult, FlightResult } from '../src/contracts';
import { LEVELS } from '../src/levels/levels';
import { applyDeepRun, summaryOfAttempt, type RunOutcome } from '../src/levels/progress';
import { recordOfAttempt } from '../src/levels/run';
import type { LevelId, SaveData } from '../src/levels/save';
import { deepReport, type ReportModel } from '../src/ui/report';

export function applyAttempt(save: SaveData, levelId: LevelId, abduct: AbductResult, flight: FlightResult, rng?: () => number): RunOutcome {
  const level = LEVELS.find((l) => l.id === levelId)!;
  return applyDeepRun(save, levelId, summaryOfAttempt(level, abduct, flight), rng);
}

export function attemptReport(levelIndex: number, abduct: AbductResult, flight: FlightResult, outcome: RunOutcome): ReportModel {
  return deepReport(recordOfAttempt(LEVELS[levelIndex]!, levelIndex, abduct, flight), outcome);
}
