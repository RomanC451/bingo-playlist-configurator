import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/api-auth";
import { userCanOrganizeAmbassadors } from "@/lib/ambassadors/organizer";

export async function GET() {
  const { session, error } = await requireAuth();
  if (error) return error;

  const allowed = await userCanOrganizeAmbassadors(session!.user!.id, session!.user!.email);
  return NextResponse.json({ allowed });
}
