import { redirect } from "next/navigation";
import { AmbassadorLoginForm } from "@/components/ambassadors/AmbassadorLoginForm";
import { googleAuthConfigured } from "@/lib/ambassadors/google-auth";
import { AMBASSADOR_ROUTES } from "@/lib/ambassadors/routes";
import { currentAmbassadorId } from "@/lib/ambassadors/session";

export default async function AmbassadorLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await currentAmbassadorId()) redirect(AMBASSADOR_ROUTES.overview);
  const { error } = await searchParams;
  return <AmbassadorLoginForm googleEnabled={googleAuthConfigured()} googleError={error === "google"} />;
}
