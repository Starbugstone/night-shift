// Types for scripts/ci-shards.mjs, read by tests/shell-ci-shards.test.ts.
export const ROOT: string;
export const SHARDS: number;
export const GROUPS: number;
export interface Entry { id: string; files: string[] }
export interface ListedCase { name: string; file: string }
export interface JsonReport { testResults: { name: string; assertionResults: { ancestorTitles: string[]; title: string; status?: string }[] }[] }
export function testFiles(dir?: string): string[];
export function plan(files?: readonly string[]): Entry[];
export function reportCases(report: JsonReport): string[];
export function unpassedCases(report: JsonReport): string[];
export function caseProblems(discovered: readonly ListedCase[], reports: Map<string, JsonReport>, entries: readonly Entry[]): string[];
export function levelIds(discovered: readonly ListedCase[]): string[];
