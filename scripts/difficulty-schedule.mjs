// Mean Vitest Duration (seconds, rounded) from two full 20-seed sweeps:
// review/zone-tells/difficulty/{before,after}/<id>.log. Keep the weights in the
// checkout so independent CI jobs always agree, even on different machines.
const seconds = new Map([
  ['level1', 70], ['level2', 114], ['birch_bakery', 37], ['birch_neighbours', 95],
  ['level3', 450], ['level4', 472], ['level5', 228], ['level6', 311], ['level7', 288],
  ['level8', 62], ['level9', 368], ['level10', 250], ['level11', 323], ['level12', 292],
]);

/** Unmeasured levels get the sample median until the next timing update. */
export const releaseSeconds = id => seconds.get(id) ?? 269;

/** Each discovered level goes to the lightest group, longest first. Break
 * ties by level id and then group number, independent of vitest list order. */
export function releaseGroups(ids, count) {
  if (!Number.isSafeInteger(count) || count < 1 || count > ids.length) {
    throw new Error(`Cannot split ${ids.length} levels into ${count} nonempty groups`);
  }
  const groups = Array.from({ length: count }, () => ({ ids: [], load: 0 }));
  const ordered = [...ids].sort().sort((a, b) => releaseSeconds(b) - releaseSeconds(a));
  for (const id of ordered) {
    const group = groups.reduce((best, next) => next.load < best.load ? next : best);
    group.ids.push(id);
    group.load += releaseSeconds(id);
  }
  return groups.map(group => group.ids);
}
