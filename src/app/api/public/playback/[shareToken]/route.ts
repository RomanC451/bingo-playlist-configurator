import { NextResponse } from "next/server";
import {
  PlaybackShareError,
  mapPublicPlaybackSession,
  resolvePlaybackShareSession,
} from "@/lib/public-playback";

type RouteContext = { params: Promise<{ shareToken: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { shareToken } = await context.params;

  try {
    const bingoSession = await resolvePlaybackShareSession(shareToken);
    return NextResponse.json({
      session: mapPublicPlaybackSession(bingoSession),
    });
  } catch (err) {
    if (err instanceof PlaybackShareError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    throw err;
  }
}
