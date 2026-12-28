import { redirect } from "next/navigation";
import { AmbassadorRules } from "@/components/ambassadors/AmbassadorRules";
import { AMBASSADOR_ROUTES } from "@/lib/ambassadors/routes";
import { currentAmbassadorId } from "@/lib/ambassadors/session";

export default async function AmbassadorRulesPage() {
  if (!(await currentAmbassadorId())) redirect(AMBASSADOR_ROUTES.login);
  return <AmbassadorRules />;
}
