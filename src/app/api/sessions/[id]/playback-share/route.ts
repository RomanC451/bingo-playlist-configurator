import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/api-auth";
import { generatePlaybackShareToken } from "@/lib/public-playback";
import { prisma } from "@/lib/db";
import {
  isTeamManager,
  requireSessionAccess,
  requireSessionAdmin,
  teamAccessResponse,
} from "@/lib/team-auth";

const patchSchema = z.object({
  enabled: z.boolean().optional(),
  rotateToken: z.boolean().optional(),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { session, error } = await requireAuth();
  if (error) return error;

  const { id: sessionId } = await context.params;
  const userId = session!.user!.id;

  try {
    const { bingoSession, membership } = await requireSessionAccess(sessionId, userId);
    const canManage =
      !bingoSession.teamId || (membership != null && isTeamManager(membership.role));

    const share = await prisma.bingoSession.findUnique({
      where: { id: sessionId },
      select: { playbackShareEnabled: true, playbackShareToken: true },
    });

    return NextResponse.json({
      playbackShareEnabled: share?.playbackShareEnabled ?? false,
      playbackShareToken: share?.playbackShareToken ?? null,
      canManage,
    });
  } catch (err) {
    const response = teamAccessResponse(err);
    if (response) return response;
    throw err;
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const { session, error } = await requireAuth();
  if (error) return error;

  const { id: sessionId } = await context.params;
  const userId = session!.user!.id;

  try {
    await requireSessionAdmin(sessionId, userId);

    const body = await request.json();
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }

    const current = await prisma.bingoSession.findUnique({
      where: { id: sessionId },
      select: { playbackShareEnabled: true, playbackShareToken: true },
    });

    if (!current) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    let playbackShareEnabled = current.playbackShareEnabled;
    let playbackShareToken = current.playbackShareToken;

    if (parsed.data.enabled !== undefined) {
      playbackShareEnabled = parsed.data.enabled;
      if (playbackShareEnabled && !playbackShareToken) {
        playbackShareToken = generatePlaybackShareToken();
      }
    }

    if (parsed.data.rotateToken) {
      playbackShareToken = generatePlaybackShareToken();
      playbackShareEnabled = true;
    }

    const updated = await prisma.bingoSession.update({
      where: { id: sessionId },
      data: { playbackShareEnabled, playbackShareToken },
      select: {
        playbackShareEnabled: true,
        playbackShareToken: true,
      },
    });

    return NextResponse.json({
      playbackShareEnabled: updated.playbackShareEnabled,
      playbackShareToken: updated.playbackShareToken,
    });
  } catch (err) {
    const response = teamAccessResponse(err);
    if (response) return response;
    throw err;
  }
}
