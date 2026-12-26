import { redirect } from "next/navigation";
import { AmbassadorRules } from "@/components/ambassadors/AmbassadorRules";
import { currentAmbassadorId } from "@/lib/ambassadors/session";

export default async function AmbassadorRulesPage() {
  const ambassadorId = await currentAmbassadorId();
  if (!ambassadorId) redirect("/ambassador/login");
  return <AmbassadorRules />;
}
