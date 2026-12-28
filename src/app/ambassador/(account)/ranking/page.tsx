import { redirect } from "next/navigation";
import { AmbassadorRankingTab } from "@/components/ambassadors/AmbassadorDashboard";
import { AMBASSADOR_ROUTES } from "@/lib/ambassadors/routes";
import { currentAmbassadorId } from "@/lib/ambassadors/session";

export default async function AmbassadorRankingPage() {
  if (!(await currentAmbassadorId())) redirect(AMBASSADOR_ROUTES.login);
  return <AmbassadorRankingTab />;
}
