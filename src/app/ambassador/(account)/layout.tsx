import { redirect } from "next/navigation";
import { AmbassadorAccount } from "@/components/ambassadors/AmbassadorDashboard";
import { AMBASSADOR_ROUTES } from "@/lib/ambassadors/routes";
import { currentAmbassadorId } from "@/lib/ambassadors/session";

export default async function AmbassadorAccountLayout({ children }: { children: React.ReactNode }) {
  // Checked here so a signed-out load gets a real redirect before loading.tsx starts streaming.
  // Each page checks again because layouts do not re-render on client navigation.
  if (!(await currentAmbassadorId())) redirect(AMBASSADOR_ROUTES.login);
  return <AmbassadorAccount>{children}</AmbassadorAccount>;
}
