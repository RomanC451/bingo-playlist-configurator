import {
  ambassadorActionLabel,
  ambassadorLevelName,
  formatAmbassadorPoints,
} from "@/lib/ambassadors/copy";
import { AMBASSADOR_ROUTES } from "@/lib/ambassadors/routes";
import { parseLocale } from "@/lib/i18n/locale";
import type { PushEvent } from "./events";

export type PushMessage = { title: string; body: string; url: string; tag: string };

const ORGANIZER_URL = "/ambassadors";

export function organizerMessage(event: PushEvent, localeValue: string | null | undefined): PushMessage | null {
  const locale = parseLocale(localeValue);
  const ro = locale === "ro";
  switch (event.kind) {
    case "activitySubmitted":
      return {
        title: ro ? "Activitate nouă de verificat" : "New activity to review",
        body: `${event.ambassadorName}: ${ambassadorActionLabel(event.actionType, locale, event.actionType)}`,
        url: ORGANIZER_URL,
        tag: "ambassador-activity",
      };
    case "ambassadorSignedUp":
      return {
        title: ro ? "Ambasador nou înscris" : "New ambassador signup",
        body: ro
          ? `${event.ambassadorName} așteaptă confirmarea.`
          : `${event.ambassadorName} is waiting for confirmation.`,
        url: ORGANIZER_URL,
        tag: "ambassador-signup",
      };
    case "checkpointReached": {
      const level = ambassadorLevelName(event.levelName, locale);
      const points = formatAmbassadorPoints(event.points, locale);
      return {
        title: ro ? `${event.ambassadorName} a ajuns ${level}` : `${event.ambassadorName} reached ${level}`,
        body: ro ? `${points} aprobate.` : `${points} approved.`,
        url: ORGANIZER_URL,
        tag: `ambassador-checkpoint-${event.ambassadorId}`,
      };
    }
    case "activityApproved":
      return null;
  }
}

export function ambassadorMessage(event: PushEvent): PushMessage | null {
  switch (event.kind) {
    case "activityApproved":
      return {
        title: "Activitate aprobată",
        body: `${ambassadorActionLabel(event.actionType, "ro", event.actionType)}: +${formatAmbassadorPoints(event.points, "ro")}`,
        url: AMBASSADOR_ROUTES.overview,
        tag: "ambassador-approved",
      };
    case "checkpointReached":
      return {
        title: `Felicitări! Ai ajuns ${ambassadorLevelName(event.levelName, "ro")}`,
        body: `Ai ${formatAmbassadorPoints(event.points, "ro")}. Vezi recompensele deblocate.`,
        url: AMBASSADOR_ROUTES.overview,
        tag: "ambassador-checkpoint",
      };
    case "activitySubmitted":
    case "ambassadorSignedUp":
      return null;
  }
}
