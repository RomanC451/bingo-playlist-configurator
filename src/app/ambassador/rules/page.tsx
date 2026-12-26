import { redirect } from "next/navigation";
import { AmbassadorDashboard } from "@/components/ambassadors/AmbassadorDashboard";
import { currentAmbassadorId } from "@/lib/ambassadors/session";

export default async function AmbassadorRulesPage() {
  const ambassadorId = await currentAmbassadorId();
  if (!ambassadorId) redirect("/ambassador/login");
  return <AmbassadorDashboard initialTab="rules" />;
}
