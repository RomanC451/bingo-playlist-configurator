import { redirect } from "next/navigation";
import { AmbassadorLoginForm } from "@/components/ambassadors/AmbassadorLoginForm";
import { AMBASSADOR_ROUTES } from "@/lib/ambassadors/routes";
import { currentAmbassadorId } from "@/lib/ambassadors/session";

export default async function AmbassadorLoginPage() {
  if (await currentAmbassadorId()) redirect(AMBASSADOR_ROUTES.overview);
  return <AmbassadorLoginForm />;
}
