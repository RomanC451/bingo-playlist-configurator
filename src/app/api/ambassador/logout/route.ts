import { NextResponse } from "next/server";
import { clearAmbassadorSession } from "@/lib/ambassadors/session";

export async function POST() {
  await clearAmbassadorSession();
  return NextResponse.json({ success: true });
}
