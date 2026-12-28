import { redirect } from "next/navigation";
import { AmbassadorRegisterForm } from "@/components/ambassadors/AmbassadorRegisterForm";
import { AMBASSADOR_ROUTES } from "@/lib/ambassadors/routes";
import { currentAmbassadorId } from "@/lib/ambassadors/session";

export default async function AmbassadorRegisterPage() {
  if (await currentAmbassadorId()) redirect(AMBASSADOR_ROUTES.overview);
  return <AmbassadorRegisterForm />;
}
