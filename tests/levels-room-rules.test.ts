// Room rules are level data (docs/ENGINE-MERGE.md A1): `roomRulesOf(level)` gives every room of a level its rules,
// with no rule table keyed by level kind or id in the game. Walks every level in LEVELS and every room they open.
import { describe, expect, it } from 'vitest';
import { FIELD_CHECK_RULES } from '../src/levels/field-check';
import { DEEP_RULES, LEVELS, levelIndexForRoom, levelRooms, roomRulesOf } from '../src/levels/levels';

describe('room rules from level data', () => {
  it('a Still asleep level runs gentle rooms; every other level fails a room when the specimen wakes', () => {
    // With waking fatal, Still asleep would only repeat Delivered; with waking harmless, Ghost would ignore the room.
    for (const level of LEVELS) {
      const rules = roomRulesOf(level);
      const asleep = level.secondStar === 'asleep';
      expect(rules, level.id).toEqual(asleep ? { wakeFails: false, hard: false } : DEEP_RULES);
    }
  });

  it('keeps the rules each room had before the merge (L1, L2 gentle; the rest deep; the Field Check its own)', () => {
    const gentle = { wakeFails: false, hard: false };
    let rooms = 0;
    for (const level of LEVELS) {
      for (const room of levelRooms(level)) {
        expect(LEVELS[levelIndexForRoom(room)], room).toBe(level);
        expect(roomRulesOf(level), `${level.id} ${room}`).toEqual(level.id === 'level1' || level.id === 'level2' ? gentle : { wakeFails: true, hard: true });
        rooms++;
      }
    }
    expect(rooms).toBe(LEVELS.reduce((n, l) => n + levelRooms(l).length, 0));
    expect(FIELD_CHECK_RULES).toEqual({ hard: true, wakeFails: false });
  });
});
