import { TeamRole } from "@prisma/client";
import { internalError } from "@/lib/api-errors";
import { requireAuth } from "@/lib/api-auth";
import { prisma } from "@/lib/db";

export function organizerEmails(raw = process.env.AMBASSADOR_ORGANIZER_EMAILS ?? "") {
  return raw
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function organizerAccess(input: {
  email?: string | null;
  allowedEmails: string[];
  managesOldestTeam: boolean;
}) {
  if (input.allowedEmails.length > 0) {
    return Boolean(input.email && input.allowedEmails.includes(input.email.toLowerCase()));
  }
  return input.managesOldestTeam;
}

export async function userCanOrganizeAmbassadors(userId: string, email?: string | null) {
  const allowedEmails = organizerEmails();
  if (allowedEmails.length > 0) {
    return organizerAccess({ email, allowedEmails, managesOldestTeam: false });
  }

  const oldestTeam = await prisma.team.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (!oldestTeam) return false;

  const membership = await prisma.teamMember.findFirst({
    where: {
      userId,
      teamId: oldestTeam.id,
      role: { in: [TeamRole.OWNER, TeamRole.ADMIN] },
    },
    select: { id: true },
  });
  return organizerAccess({
    email,
    allowedEmails,
    managesOldestTeam: membership != null,
  });
}

export function organizerRecipients(input: {
  allowedEmails: string[];
  candidates: { id: string; email: string | null; managesOldestTeam: boolean }[];
}) {
  return input.candidates
    .filter((candidate) =>
      organizerAccess({
        email: candidate.email,
        allowedEmails: input.allowedEmails,
        managesOldestTeam: candidate.managesOldestTeam,
      }),
    )
    .map((candidate) => candidate.id);
}

/** Every account that may verify ambassadors, using the same rule as `userCanOrganizeAmbassadors`. */
export async function ambassadorOrganizerUserIds(): Promise<string[]> {
  const allowedEmails = organizerEmails();
  if (allowedEmails.length > 0) {
    const users = await prisma.user.findMany({
      where: { email: { in: allowedEmails, mode: "insensitive" } },
      select: { id: true, email: true },
    });
    return organizerRecipients({
      allowedEmails,
      candidates: users.map((user) => ({ ...user, managesOldestTeam: false })),
    });
  }

  const oldestTeam = await prisma.team.findFirst({
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
  if (!oldestTeam) return [];

  const managers = await prisma.teamMember.findMany({
    where: { teamId: oldestTeam.id, role: { in: [TeamRole.OWNER, TeamRole.ADMIN] } },
    select: { user: { select: { id: true, email: true } } },
  });
  return organizerRecipients({
    allowedEmails,
    candidates: managers.map(({ user }) => ({ ...user, managesOldestTeam: true })),
  });
}

export async function requireAmbassadorOrganizer() {
  const authResult = await requireAuth();
  if (authResult.error) return authResult;

  const userId = authResult.session!.user!.id;
  const email = authResult.session!.user!.email;
  const allowed = await userCanOrganizeAmbassadors(userId, email);
  if (!allowed) {
    return {
      session: null,
      error: internalError("Only the organizing team can manage ambassadors.", 403),
    };
  }
  return authResult;
}
