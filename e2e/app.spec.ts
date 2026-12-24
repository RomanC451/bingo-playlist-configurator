import { expect, test } from "@playwright/test";
import { prisma } from "../src/lib/db";
import { E2E_USER, seedE2ePlaybackSession } from "./helpers/seed";

async function signIn(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_USER.email);
  await page.getByLabel("Password").fill(E2E_USER.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible({ timeout: 15000 });
}

test.describe("signed-in app", () => {
  test.beforeEach(async ({ context }) => {
    await context.clearCookies();
  });

  test.afterAll(async () => {
    await prisma.$disconnect();
  });

  test("opens the main signed-in pages", async ({ page }) => {
    await signIn(page);

    await page.goto("/sessions");
    await expect(page.getByRole("heading", { name: "Bingo Sessions" })).toBeVisible();

    await page.goto("/sessions/new");
    await expect(page.getByRole("heading", { name: "New bingo session" })).toBeVisible();
    await page.getByPlaceholder("80s Night Bingo").fill("E2E invalid session");
    await page.getByPlaceholder("https://open.spotify.com/playlist/... (your playlist)").fill("not-a-real-playlist");
    await page.getByRole("button", { name: "Create session" }).click();
    await expect(page.getByText(/Spotify account linked|Invalid playlist/i)).toBeVisible({
      timeout: 15000,
    });

    await page.goto("/teams");
    await expect(page.getByRole("heading", { name: "Your teams" })).toBeVisible();

    await page.goto("/profile");
    await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveValue(E2E_USER.email);

    await page.goto("/help");
    await expect(page.getByRole("heading", { name: "Help & tours" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Start", exact: true }).first()).toBeVisible();

    await page.goto("/editions");
    await expect(page.getByRole("heading", { name: "Editions" })).toBeVisible();

    await page.goto("/tools");
    await expect(page.getByRole("heading", { name: "Tools" })).toBeVisible();

    await page.goto("/tools/cheat-sheet");
    await expect(page.getByRole("heading", { name: "Cheat sheet" })).toBeVisible();

    await page.goto("/tools/giveaway");
    await expect(page.getByRole("heading", { name: "Giveaway" })).toBeVisible();

    const membership = await prisma.teamMember.findFirstOrThrow({
      where: { user: { email: E2E_USER.email } },
      select: { teamId: true, team: { select: { name: true } } },
    });
    await page.goto(`/teams/${membership.teamId}/settings`);
    await expect(page.getByRole("heading", { name: membership.team.name })).toBeVisible({
      timeout: 15000,
    });
  });

  test("creates an edition and opens a seeded session", async ({ page }) => {
    const session = await seedE2ePlaybackSession();
    const editionName = `E2E Edition ${Date.now()}`;

    await signIn(page);
    await page.goto("/editions");
    await page.getByRole("button", { name: "Create edition" }).click();
    const createDialog = page.getByRole("dialog", { name: "New edition" });
    await createDialog.getByPlaceholder("Ediția 1").fill(editionName);
    await createDialog.getByLabel("Event date").fill("2026-12-24");
    await createDialog.getByRole("button", { name: "Create edition" }).click();
    await expect(page).toHaveURL(/\/editions\//, { timeout: 15000 });
    await expect(page.getByRole("heading", { name: editionName })).toBeVisible();

    await page.goto("/sessions");
    await expect(page.getByText("E2E Playback")).toBeVisible();

    await page.goto(`/sessions/${session.id}/edit`);
    await expect(page.getByRole("heading", { name: session.name })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("Uploaded Song")).toBeVisible();

    const uploadedClip = session.trackClips.find((clip) => clip.trackName === "Uploaded Song");
    await page.goto(`/sessions/${session.id}/tracks/${uploadedClip?.id}`);
    await expect(page.getByRole("heading", { name: "Uploaded Song" })).toBeVisible({
      timeout: 15000,
    });

    await page.goto(`/sessions/${session.id}/review`);
    await expect(page.getByRole("heading", { name: "Review clips" })).toBeVisible({
      timeout: 15000,
    });

    await page.goto(`/sessions/${session.id}/guess-analytics`);
    await expect(page.getByRole("heading", { name: "ClipGuess analytics" })).toBeVisible({
      timeout: 15000,
    });

    await page.goto(`/sessions/${session.id}/guest-reviews`);
    await expect(page.getByRole("heading", { name: "Guest reviews" })).toBeVisible({
      timeout: 15000,
    });
  });

  test("signs out and shows the public landing page", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Bingo Playlist Configurator" })).toBeVisible();

    await signIn(page);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login|\/$/, { timeout: 15000 });
    await page.goto("/sessions");
    await expect(page).toHaveURL(/\/login/);
  });
});
