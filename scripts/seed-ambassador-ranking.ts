import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/db";
import { pointsForAction, type AmbassadorActionType } from "../src/lib/ambassadors/scoring";

const PASSWORD = "testpassword123";
const SEED_HASH = "ranking-seed";

const AMBASSADORS: {
  name: string;
  email: string;
  code: string;
  actions: AmbassadorActionType[];
}[] = [
  {
    name: "Elena Dobre",
    email: "ranking-elena@test.local",
    code: "ELENA",
    actions: ["PARTICIPANT", "PARTICIPANT", "PARTICIPANT", "PARTICIPANT", "PARTICIPANT", "PARTICIPANT", "PARTICIPANT", "REEL"],
  },
  {
    name: "Ana Popescu",
    email: "ranking-ana@test.local",
    code: "ANAPOP",
    actions: ["PARTICIPANT", "PARTICIPANT", "PARTICIPANT"],
  },
  {
    name: "Mihai Ionescu",
    email: "ranking-mihai@test.local",
    code: "MIHAI",
    actions: ["PARTICIPANT", "PARTICIPANT", "SHARE_POST"],
  },
  {
    name: "Vlad Marin",
    email: "ranking-vlad@test.local",
    code: "VLAD",
    actions: ["OWN_POST"],
  },
  {
    name: "Ioana Stan",
    email: "ranking-ioana@test.local",
    code: "IOANA",
    actions: [],
  },
];

function assertLocalDatabase() {
  const url = process.env.DATABASE_URL ?? "";
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed ambassador ranking data in production.");
  }
  if (!url.includes("127.0.0.1") && !url.includes("localhost")) {
    throw new Error("Refusing to seed a database that is not local.");
  }
}

async function latestEdition() {
  const edition = await prisma.bingoEdition.findFirst({
    orderBy: { number: "desc" },
    select: { id: true, number: true },
  });
  if (edition) return edition;
  return prisma.bingoEdition.create({
    data: { number: 1, name: "Ediție de test" },
    select: { id: true, number: true },
  });
}

async function replaceSeedActions(
  ambassadorId: string,
  editionId: string,
  code: string,
  actions: AmbassadorActionType[],
  sourceRowStart: number,
) {
  const previous = await prisma.ambassadorAction.findMany({
    where: { ambassadorId, proofHash: SEED_HASH },
    select: { id: true, participantId: true },
  });
  await prisma.ambassadorAction.deleteMany({
    where: { id: { in: previous.map((action) => action.id) } },
  });
  const participantIds = previous.flatMap((action) => (action.participantId ? [action.participantId] : []));
  if (participantIds.length > 0) {
    await prisma.bingoEditionParticipant.deleteMany({ where: { id: { in: participantIds } } });
  }

  let sourceRow = sourceRowStart;
  for (const type of actions) {
    let participantId: string | undefined;
    let participantName: string | undefined;
    if (type === "PARTICIPANT") {
      sourceRow += 1;
      participantName = `Participant ${code} ${sourceRow}`;
      const participant = await prisma.bingoEditionParticipant.create({
        data: {
          editionId,
          sourceRow,
          name: participantName,
          headcount: 1,
        },
        select: { id: true },
      });
      participantId = participant.id;
    }

    await prisma.ambassadorAction.create({
      data: {
        ambassadorId,
        editionId,
        type,
        status: "APPROVED",
        points: pointsForAction(type),
        proofHash: SEED_HASH,
        participantId,
        participantName,
      },
    });
  }
}

async function main() {
  assertLocalDatabase();
  const passwordHash = await bcrypt.hash(PASSWORD, 12);
  const edition = await latestEdition();

  let sourceRow = 8000;
  for (const ambassador of AMBASSADORS) {
    const saved = await prisma.ambassador.upsert({
      where: { email: ambassador.email },
      create: {
        name: ambassador.name,
        email: ambassador.email,
        passwordHash,
        code: ambassador.code,
        status: "APPROVED",
      },
      update: {
        name: ambassador.name,
        passwordHash,
        code: ambassador.code,
        status: "APPROVED",
      },
      select: { id: true },
    });
    await replaceSeedActions(saved.id, edition.id, ambassador.code, ambassador.actions, sourceRow);
    sourceRow += 20;
  }

  const signedIn = await prisma.ambassador.findUnique({
    where: { email: "walkthrough-header-ro@test.local" },
    select: { id: true, code: true },
  });
  if (signedIn) {
    await replaceSeedActions(signedIn.id, edition.id, signedIn.code ?? "MARIA10", ["PARTICIPANT"], sourceRow);
  }

  console.log("Seeded local ambassador ranking data.");
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
