import { expect, test } from "@playwright/test";
import { prisma } from "../src/lib/db";
import { E2E_USER, seedE2ePlaybackSession } from "./helpers/seed";

function appOrigin() {
  const configured = process.env.AUTH_URL?.trim();
  if (!configured) return "http://127.0.0.1:3000";
  return new URL(configured).origin;
}

test.describe("live playback", () => {
  let sessionId = "";
  let uploadedClipId = "";

  test.beforeAll(async () => {
    const session = await seedE2ePlaybackSession();
    sessionId = session.id;
    uploadedClipId = session.trackClips[1]?.id ?? "";
  });

  test.afterAll(async () => {
    await prisma.$disconnect();
  });

  test("plays the saved uploaded clip and refuses a track with no file", async ({ page }) => {
    test.setTimeout(60_000);

    const spotifyRequests: string[] = [];
    const audioRequests: string[] = [];
    page.on("request", (request) => {
      const url = request.url();
      if (url.includes("spotify.com")) spotifyRequests.push(url);
      if (url.includes("/audio/stream")) audioRequests.push(url);
    });

    const origin = appOrigin();
    await page.goto(`${origin}/login?callbackUrl=/dashboard`);
    await page.getByLabel("Email").fill(E2E_USER.email);
    await page.getByLabel("Password").fill(E2E_USER.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL((url) => url.pathname === "/dashboard", { timeout: 15_000 });

    const playbackResponse = page.waitForResponse(
      (response) =>
        response.url().includes(`/api/playback/${sessionId}`) &&
        response.request().method() === "GET",
    );
    await page.goto(`${origin}/sessions/${sessionId}/play`);
    const body = await (await playbackResponse).json();

    expect(body.devices).toBeUndefined();
    expect(body.playback).toBeUndefined();
    expect(body.resume).toBeNull();
    expect(body.session.trackClips[1]?.id).toBe(uploadedClipId);
    expect(body.session.trackClips).toEqual([
      expect.objectContaining({
        trackName: "No Audio",
        hasUploadedAudio: false,
        audioRevision: null,
        startMs: 0,
        endMs: 30_000,
      }),
      expect.objectContaining({
        trackName: "Uploaded Song",
        hasUploadedAudio: true,
        audioRevision: "2026-12-09T10:00:00.000Z",
        startMs: 5_000,
        endMs: 9_000,
        playbackRange: expect.objectContaining({ source: "saved" }),
      }),
    ]);

    await expect(page.getByRole("heading", { name: "No Audio" })).toBeVisible();
    await expect(page.getByText("This track has no uploaded audio")).toBeVisible();
    await expect(page.getByRole("button", { name: "Play", exact: true })).toBeDisabled();

    const autoNext = page.getByRole("checkbox", { name: "Auto next" });
    await expect(autoNext).toBeVisible();
    await expect(autoNext).not.toBeChecked();
    await autoNext.check();

    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Uploaded Song" })).toBeVisible();
    await expect(page.locator("[data-tutorial='now-playing']")).toHaveClass(/playback-track-in/);
    await expect(page.getByText("Saved clip")).toBeVisible();

    await expect
      .poll(() => audioRequests.find((url) => url.includes(`/tracks/${uploadedClipId}/audio/stream`)) ?? "", {
        timeout: 10_000,
      })
      .toContain("/audio/stream");

    expect(audioRequests.join(" ")).not.toContain("spotify.com");
    expect(spotifyRequests).toEqual([]);

    const user = await prisma.user.findUniqueOrThrow({
      where: { email: E2E_USER.email },
      select: { id: true },
    });
    await expect
      .poll(async () => {
        const activity = await prisma.sessionUserActivity.findUnique({
          where: { userId_sessionId: { userId: user.id, sessionId } },
          select: { playbackClipId: true },
        });
        return activity?.playbackClipId ?? null;
      })
      .toBe(uploadedClipId);
  });

  test("reopens on the saved song and position", async ({ page }) => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { email: E2E_USER.email },
      select: { id: true },
    });
    await prisma.sessionUserActivity.upsert({
      where: { userId_sessionId: { userId: user.id, sessionId } },
      create: {
        userId: user.id,
        sessionId,
        playbackClipId: uploadedClipId,
        playbackProgressMs: 7_000,
      },
      update: {
        playbackClipId: uploadedClipId,
        playbackProgressMs: 7_000,
      },
    });

    const origin = appOrigin();
    await page.goto(`${origin}/login?callbackUrl=/dashboard`);
    await page.getByLabel("Email").fill(E2E_USER.email);
    await page.getByLabel("Password").fill(E2E_USER.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL((url) => url.pathname === "/dashboard", { timeout: 15_000 });

    await page.goto(`${origin}/sessions/${sessionId}/play`);
    await expect(page.getByRole("heading", { name: "Uploaded Song" })).toBeVisible();
    await expect(page.getByText("0:02 / 0:04 within clip")).toBeVisible();
    await expect(page.getByText("This track has no uploaded audio")).toHaveCount(0);

    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await expect(page.getByRole("heading", { name: "No Audio" })).toBeVisible();
    await expect(page.getByText("0:00 / 0:30 within clip")).toBeVisible();
    await expect
      .poll(async () => {
        const activity = await prisma.sessionUserActivity.findUnique({
          where: { userId_sessionId: { userId: user.id, sessionId } },
          select: { playbackClipId: true, playbackProgressMs: true },
        });
        return activity?.playbackClipId ?? null;
      })
      .toBeNull();

    await page.reload();
    await expect(page.getByRole("heading", { name: "No Audio" })).toBeVisible();
  });
});
