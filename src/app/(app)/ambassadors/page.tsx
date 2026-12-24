import { AmbassadorsAdmin } from "@/components/ambassadors/AmbassadorsAdmin";
import { auth } from "@/lib/auth";
import { userCanOrganizeAmbassadors } from "@/lib/ambassadors/organizer";

export default async function AmbassadorsPage() {
  const session = await auth();
  const allowed =
    session?.user?.id != null &&
    (await userCanOrganizeAmbassadors(session.user.id, session.user.email));

  if (!allowed) {
    return <p className="text-sm text-red-600">Only the organizing team can manage ambassadors.</p>;
  }

  return <AmbassadorsAdmin />;
}
