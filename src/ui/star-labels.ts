// The star captions a level shows (report, memo): its three, plus the town pickup star named after
// the pickup where the map has one (every level after L1). Star 2 follows the level's `secondStar`.
import { tr } from '../i18n';
import { targetCount } from '../levels/levels';
import type { LevelDef } from '../levels/types';

export function shownStarLabels(lv: LevelDef): string[] {
  const { starLabels, timeTrial } = tr();
  const base = lv.id === 'level8' ? timeTrial.stars : [
    // "Delivered" for one or two specimens, "Delivered all 3" for three
    (targetCount(lv) < 3 ? starLabels.tutorial : starLabels.deep)[0]!,
    (lv.secondStar === 'asleep' ? starLabels.tutorial : starLabels.deep)[1]!,
    starLabels.deep[2]!,
  ];
  const id = lv.map.collectible?.id;
  if (id === 'bypass_towel') return [...base, tr().dispatch2199.towel];
  return id ? [...base, tr().mapCollectibles.items[id].name] : [...base];
}
