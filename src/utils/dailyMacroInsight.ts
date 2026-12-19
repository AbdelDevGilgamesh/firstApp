export type MacroInsightKind = 'protein' | 'carbs' | 'fat' | 'onTrack';

export type MacroTotalsInput = {
  protein: number;
  carbs: number;
  fat: number;
};

export type MacroGoalsInput = {
  protein: number;
  carbs: number;
  fat: number;
};

export type DailyMacroInsight = {
  kind: MacroInsightKind;
  messageKey:
    | 'today.addMoreProteinToday'
    | 'today.addMoreCarbsToday'
    | 'today.addMoreHealthyFatsToday'
    | 'today.youAreOnTrackToday';
  badgeKey:
    | 'today.protein'
    | 'today.carbs'
    | 'today.fat'
    | 'today.onTrack';
};

function getRelativeNeed(consumed: number, target: number) {
  if (target <= 0) {
    return 0;
  }

  return Math.max(target - consumed, 0) / target;
}

export function getDailyMacroInsight(
  consumed: MacroTotalsInput,
  targets: MacroGoalsInput,
): DailyMacroInsight {
  const needs = [
    {
      kind: 'protein' as const,
      need: getRelativeNeed(consumed.protein, targets.protein),
      messageKey: 'today.addMoreProteinToday' as const,
      badgeKey: 'today.protein' as const,
    },
    {
      kind: 'carbs' as const,
      need: getRelativeNeed(consumed.carbs, targets.carbs),
      messageKey: 'today.addMoreCarbsToday' as const,
      badgeKey: 'today.carbs' as const,
    },
    {
      kind: 'fat' as const,
      need: getRelativeNeed(consumed.fat, targets.fat),
      messageKey: 'today.addMoreHealthyFatsToday' as const,
      badgeKey: 'today.fat' as const,
    },
  ].sort((left, right) => right.need - left.need);

  if (needs.every((item) => item.need <= 0.1)) {
    return {
      kind: 'onTrack',
      messageKey: 'today.youAreOnTrackToday',
      badgeKey: 'today.onTrack',
    };
  }

  return {
    kind: needs[0].kind,
    messageKey: needs[0].messageKey,
    badgeKey: needs[0].badgeKey,
  };
}
