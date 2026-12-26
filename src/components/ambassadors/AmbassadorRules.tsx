"use client";

import {
  Camera,
  Clapperboard,
  Gift,
  Globe,
  Megaphone,
  PenLine,
  Repeat2,
  Share2,
  Ticket,
  UserPlus,
} from "lucide-react";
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
  type AmbassadorActionType,
} from "@/lib/ambassadors/scoring";

const LEVELS = [...AMBASSADOR_LEVELS].sort((a, b) => a.minPoints - b.minPoints);

const ACTION_ICONS: Record<AmbassadorActionType, typeof Share2> = {
  SHARE_POST: Share2,
  REPOST_STORY: Repeat2,
  OWN_STORY: Megaphone,
  OWN_POST: PenLine,
  REEL: Clapperboard,
  PARTICIPANT: UserPlus,
};

const LEVEL_TONES = [
  { bar: "bg-[#ffe14a]", badge: "bg-[#fff4c8] text-[#8a5a00]" },
  { bar: "bg-[#ff4fa3]", badge: "bg-[#fff0f6] text-[#b01058]" },
  { bar: "bg-[#2ec4f0]", badge: "bg-[#e8f9fe] text-[#0b6f8a]" },
] as const;

export function AmbassadorRules() {
  const { lang, copy } = useAmbassadorLanguage();

  const validItems = [
    {
      title: copy.shareTask,
      icon: Share2,
      facts: [copy.rulesNeedPublic, copy.rulesNeedShot],
    },
    {
      title: copy.originalTask,
      icon: PenLine,
      facts: [copy.rulesNeedCorrect, copy.rulesNeedOrganizer, copy.rulesNeedShot],
    },
    {
      title: ambassadorActionLabel("REEL", lang, AMBASSADOR_ACTION_LABELS.REEL),
      icon: Clapperboard,
      facts: [copy.rulesNeedPublic, copy.rulesNeedEvent, copy.rulesNeedShot],
    },
    {
      title: ambassadorActionLabel("PARTICIPANT", lang, AMBASSADOR_ACTION_LABELS.PARTICIPANT),
      icon: UserPlus,
      facts: [copy.rulesNeedCredit],
    },
  ];

  return (
    <section className="space-y-4">
      <div className="rounded-[24px] border border-[#e4d3b4] bg-[#fffaf1] p-4 sm:p-5">
        <h2 className="text-xl font-semibold tracking-tight text-[#2ec4f0] sm:text-3xl">{copy.rulesTitle}</h2>
        <p className="mt-3 inline-flex min-h-11 items-center rounded-full bg-[#fff4c8] px-3 text-sm font-medium text-[#8a5a00]">
          {copy.rulesLead}
        </p>
      </div>

      <section aria-labelledby="rules-points" className="rounded-[24px] border border-[#e4d3b4] bg-[#fffaf1] p-4 sm:p-5">
        <h3 id="rules-points" className="text-base font-semibold">{copy.rulesPointsTitle}</h3>
        <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {AMBASSADOR_ACTION_TYPES.map((type) => {
            const Icon = ACTION_ICONS[type];
            const points = pointsForAction(type);
            return (
              <li key={type} className="rounded-[20px] border border-[#e4d3b4] bg-white px-3 py-3">
                <span className="flex size-9 items-center justify-center rounded-2xl bg-[#fff0f6] text-[#d4146a]">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <p className="mt-3 text-3xl font-semibold tracking-tight text-[#d4146a]">{points}</p>
                <p className="text-xs font-medium text-[#3f3a33]">{formatAmbassadorPoints(points, lang)}</p>
                <p className="mt-2 text-sm font-medium leading-snug">
                  {ambassadorActionLabel(type, lang, AMBASSADOR_ACTION_LABELS[type])}
                </p>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="rules-levels" className="rounded-[24px] border border-[#e4d3b4] bg-[#fffaf1] p-4 sm:p-5">
        <h3 id="rules-levels" className="text-base font-semibold">{copy.rulesLevelsTitle}</h3>
        <ol className="mt-3 grid gap-2 sm:grid-cols-3">
          {LEVELS.map((level, index) => {
            const tone = LEVEL_TONES[index];
            return (
              <li key={level.id} className="overflow-hidden rounded-[20px] border border-[#e4d3b4] bg-white">
                <div className={`h-1.5 ${tone.bar}`} />
                <div className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold">{ambassadorLevelName(level.name, lang)}</p>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tone.badge}`}>
                      {formatAmbassadorPoints(level.minPoints, lang)}
                    </span>
                  </div>
                  <ul className="mt-3 space-y-1.5">
                    {level.rewards.map((reward) => (
                      <li key={reward} className="flex items-start gap-2 text-sm text-[#3f3a33]">
                        <Gift className="mt-0.5 size-3.5 shrink-0 text-[#d4146a]" aria-hidden="true" />
                        <span>{ambassadorReward(reward, lang)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section aria-labelledby="rules-valid" className="rounded-[24px] border border-[#e4d3b4] bg-[#fffaf1] p-4 sm:p-5">
        <h3 id="rules-valid" className="text-base font-semibold">{copy.rulesValidTitle}</h3>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {validItems.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.title} className="rounded-[20px] border border-[#e4d3b4] bg-white p-3">
                <div className="flex items-center gap-2">
                  <span className="flex size-9 items-center justify-center rounded-2xl bg-[#e8f9fe] text-[#0b6f8a]">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <p className="text-sm font-semibold leading-snug">{item.title}</p>
                </div>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {item.facts.map((fact) => (
                    <li key={fact} className="rounded-full bg-[#fff4c8] px-2.5 py-1 text-xs font-medium text-[#8a5a00]">
                      {fact}
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          <p className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#e4d3b4] bg-white px-3 text-sm text-[#3f3a33]">
            <Camera className="size-4 text-[#d4146a]" aria-hidden="true" />
            {copy.rulesNeedShot}
          </p>
          <p className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#e4d3b4] bg-white px-3 text-sm text-[#3f3a33]">
            <Globe className="size-4 text-[#d4146a]" aria-hidden="true" />
            {copy.rulesNeedPublic}
          </p>
          <p className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#e4d3b4] bg-white px-3 text-sm text-[#3f3a33]">
            <Ticket className="size-4 text-[#d4146a]" aria-hidden="true" />
            {copy.rulesNoDup}
          </p>
        </div>
      </section>
    </section>
  );
}
