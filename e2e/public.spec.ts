import { expect, test } from "@playwright/test";
import { prisma } from "../src/lib/db";
import { enableE2eShareLinks, seedE2ePlaybackSession } from "./helpers/seed";

test.describe("public share links", () => {
  test.afterAll(async () => {
    await prisma.$disconnect();
  });

  test("opens guess, review, and playback links for a shared session", async ({ page }) => {
    const session = await seedE2ePlaybackSession();
    const links = await enableE2eShareLinks(session.id);

    await page.goto(`/guess/${links.guessShareToken}`);
    await expect(page.getByRole("heading", { name: links.name })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("Clip guess")).toBeVisible();
    await expect(page.getByRole("button", { name: "Start", exact: true })).toBeVisible();

    await page.goto(`/review/${links.reviewShareToken}`);
    await expect(page.getByRole("heading", { name: links.name })).toBeVisible({ timeout: 15000 });
    await page.getByLabel("First name").fill("Guest Reviewer");
    await page.getByRole("button", { name: "Start reviewing" }).click();
    await expect(page.getByRole("heading", { name: links.name })).toBeVisible({ timeout: 15000 });

    await page.goto(`/play/${links.playbackShareToken}`);
    await expect(page.getByRole("heading", { name: links.name })).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: "Play", exact: true }).click();
    await expect(page.getByRole("heading", { name: "No Audio" })).toBeVisible({ timeout: 15000 });
  });

  test("rejects a disabled or unknown share link", async ({ page }) => {
    await page.goto("/guess/missing-share-token");
    await expect(page.getByText("Guess link not found or disabled")).toBeVisible({ timeout: 15000 });

    await page.goto("/review/missing-share-token");
    await expect(page.getByText("Review link not found or disabled")).toBeVisible({ timeout: 15000 });

    await page.goto("/play/missing-share-token");
    await expect(page.getByText("Playback link not found or disabled")).toBeVisible({
      timeout: 15000,
    });
  });
});
