import { NextResponse } from "next/server";
import { pushConfig } from "@/lib/push/config";

export async function GET() {
  return NextResponse.json({ publicKey: pushConfig()?.publicKey ?? null });
}
