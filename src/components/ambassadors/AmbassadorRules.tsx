"use client";

import { useAmbassadorLanguage } from "@/components/ambassadors/AmbassadorLanguage";
import {
  ambassadorActionLabel,
  ambassadorLevelName,
  ambassadorReward,
  formatAmbassadorPoints,
} from "@/lib/ambassadors/copy";
import {
  AMBASSADOR_ACTION_LABELS,
  AMBASSADOR_ACTION_TYPES,
  AMBASSADOR_LEVELS,
  pointsForAction,
} from "@/lib/ambassadors/scoring";

const LEVELS = [...AMBASSADOR_LEVELS].sort((a, b) => a.minPoints - b.minPoints);

export function AmbassadorRules() {
  const { lang, copy } = useAmbassadorLanguage();

  return (
    <section className="rounded-[24px] border border-[#e4d3b4] bg-[#fffaf1] p-4 sm:p-5">
      <h2 className="text-xl font-semibold tracking-tight text-[#2ec4f0] sm:text-3xl">{copy.rulesTitle}</h2>
      <p className="mt-2 text-sm text-[#3f3a33]">{copy.rulesLead}</p>

      <h3 className="mt-5 text-base font-semibold">{copy.rulesPointsTitle}</h3>
      <ul className="mt-2 space-y-2">
        {AMBASSADOR_ACTION_TYPES.map((type) => (
          <li key={type} className="flex items-start justify-between gap-3 rounded-[18px] border border-[#e4d3b4] bg-white px-3 py-3">
            <p className="text-sm font-medium">{ambassadorActionLabel(type, lang, AMBASSADOR_ACTION_LABELS[type])}</p>
            <p className="shrink-0 text-sm font-semibold">{formatAmbassadorPoints(pointsForAction(type), lang)}</p>
          </li>
        ))}
      </ul>

      <h3 className="mt-5 text-base font-semibold">{copy.rulesLevelsTitle}</h3>
      <ul className="mt-2 space-y-2">
        {LEVELS.map((level) => (
          <li key={level.id} className="rounded-[18px] border border-[#e4d3b4] bg-white px-3 py-3">
            <div className="flex items-start justify-between gap-3">
              <p className="font-medium">{ambassadorLevelName(level.name, lang)}</p>
              <p className="shrink-0 text-sm font-semibold">{formatAmbassadorPoints(level.minPoints, lang)}</p>
            </div>
            <p className="mt-1 text-sm text-[#3f3a33]">
              {level.rewards.map((reward) => ambassadorReward(reward, lang)).join(" · ")}
            </p>
          </li>
        ))}
      </ul>

      <h3 className="mt-5 text-base font-semibold">{copy.rulesValidTitle}</h3>
      <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-[#3f3a33]">
        <li>{copy.rulesShare}</li>
        <li>{copy.rulesOriginal}</li>
        <li>{copy.rulesReel}</li>
        <li>{copy.rulesParticipant}</li>
        <li>{copy.rulesScreenshot}</li>
      </ul>
    </section>
  );
}
