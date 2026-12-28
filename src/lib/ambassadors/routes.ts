export const AMBASSADOR_ROUTES = {
  landing: "/ambassador",
  login: "/ambassador/login",
  register: "/ambassador/register",
  overview: "/ambassador/overview",
  ranking: "/ambassador/ranking",
  rules: "/ambassador/rules",
} as const;

export const AMBASSADOR_TABS = ["overview", "ranking", "rules"] as const;

export type AmbassadorTab = (typeof AMBASSADOR_TABS)[number];

export function ambassadorTabForPath(pathname: string): AmbassadorTab {
  const path = pathname.replace(/\/+$/, "");
  return AMBASSADOR_TABS.find((tab) => AMBASSADOR_ROUTES[tab] === path) ?? "overview";
}
