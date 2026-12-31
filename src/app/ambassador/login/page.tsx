import { redirect } from "next/navigation";
import { AmbassadorLoginForm } from "@/components/ambassadors/AmbassadorLoginForm";
import { AMBASSADOR_ROUTES } from "@/lib/ambassadors/routes";
import { currentAmbassadorId } from "@/lib/ambassadors/session";
import { ambassadorLoginDefaults } from "@/lib/dev-login-defaults";

export default async function AmbassadorLoginPage() {
  if (await currentAmbassadorId()) redirect(AMBASSADOR_ROUTES.overview);
  const defaults = ambassadorLoginDefaults();
  return (
    <AmbassadorLoginForm
      defaultEmail={defaults.email}
      defaultPassword={defaults.password}
    />
  );
}
