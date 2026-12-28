import type { Locale } from "@/lib/i18n/locale";

export type PushToggleCopy = {
  title: string;
  offHint: string;
  onHint: string;
  enable: string;
  disable: string;
  denied: string;
  unsupported: string;
  failed: string;
};

const ro = {
  enable: "Pornește notificările",
  disable: "Oprește",
  denied: "Notificările sunt blocate pentru acest site. Permite-le din setările browserului.",
  unsupported:
    "Acest browser nu suportă notificări push. Pe iPhone, adaugă mai întâi aplicația pe ecranul principal.",
  failed: "Notificările nu au putut fi schimbate.",
};

export const organizerPushCopy: Record<Locale, PushToggleCopy> = {
  en: {
    title: "Push notifications",
    offHint: "Get a notification for new ambassador signups, new activities, and checkpoints reached.",
    onHint: "Notifications are on in this browser.",
    enable: "Turn on notifications",
    disable: "Turn off",
    denied: "Notifications are blocked for this site. Allow them in the browser settings.",
    unsupported:
      "This browser does not support push notifications. On iPhone, add the app to the Home Screen first.",
    failed: "Could not change notifications.",
  },
  ro: {
    ...ro,
    title: "Notificări push",
    offHint: "Primește o notificare pentru ambasadori noi, activități noi și praguri atinse.",
    onHint: "Notificările sunt pornite în acest browser.",
  },
};

export const ambassadorPushCopy: PushToggleCopy = {
  ...ro,
  title: "Notificări",
  offHint: "Află imediat când îți este aprobată o activitate sau când atingi un nou prag.",
  onHint: "Notificările sunt pornite pe acest dispozitiv.",
};
