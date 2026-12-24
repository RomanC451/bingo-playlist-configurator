import { expect, test } from "@playwright/test";
import { prisma } from "../src/lib/db";
import { E2E_USER } from "./helpers/seed";

const PROOF_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

async function signInOrganizer(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(E2E_USER.email);
  await page.getByLabel("Password").fill(E2E_USER.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible({ timeout: 15000 });
}

async function ensureEdition() {
  const latest = await prisma.bingoEdition.findFirst({
    orderBy: { number: "desc" },
    select: { id: true, number: true },
  });
  if (latest) return latest;

  return prisma.bingoEdition.create({
    data: { number: 1, name: "E2E Edition" },
    select: { id: true, number: true },
  });
}

test.describe("ambassadors", () => {
  test.afterAll(async () => {
    await prisma.ambassador.deleteMany({
      where: { email: { startsWith: "e2e-ambassador-" } },
    });
    await prisma.$disconnect();
  });

  test("lets an ambassador sign up, log an action, and see the approved score", async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    await ensureEdition();

    const stamp = Date.now();
    const name = `E2E Ambassador ${stamp}`;
    const email = `e2e-ambassador-${stamp}@test.local`;
    const code = `E2E${String(stamp).slice(-6)}`;

    const ambassadorContext = await browser.newContext();
    const ambassadorPage = await ambassadorContext.newPage();

    await ambassadorPage.goto("/ambassador");
    await expect(ambassadorPage).toHaveURL(/\/ambassador\/login/);

    await ambassadorPage.goto("/ambassador/register");
    await ambassadorPage.getByLabel("Name").fill(name);
    await ambassadorPage.getByLabel("Email").fill(email);
    await ambassadorPage.getByLabel("Password").fill("testpassword123");
    await ambassadorPage.getByRole("button", { name: "Request access" }).click();
    await expect(ambassadorPage.getByRole("heading", { name: `Hello, ${name}` })).toBeVisible({
      timeout: 15000,
    });
    await expect(
      ambassadorPage.getByText("Your signup is waiting for the organizing team to confirm it."),
    ).toBeVisible();
    await expect(ambassadorPage.getByRole("heading", { name: "Getting started" })).toHaveCount(0);
    await expect(ambassadorPage.getByRole("heading", { name: "Change password" })).toHaveCount(0);

    const organizerContext = await browser.newContext();
    const organizerPage = await organizerContext.newPage();
    await signInOrganizer(organizerPage);
    await organizerPage.goto("/ambassadors");
    await expect(organizerPage.getByRole("heading", { name: "Ambassadors" })).toBeVisible({
      timeout: 15000,
    });

    const signup = organizerPage.locator("li").filter({ hasText: email });
    await expect(signup.getByText(name)).toBeVisible();
    await signup.getByRole("button", { name: "Confirm" }).click();
    await expect(signup).toHaveCount(0, { timeout: 15000 });

    await ambassadorPage.reload();
    await expect(ambassadorPage.getByRole("heading", { name: "Getting started" })).toBeVisible({
      timeout: 15000,
    });
    await expect(ambassadorPage.getByLabel("Edition")).toHaveCount(0);
    await expect(ambassadorPage.getByText("Edition", { exact: true })).toHaveCount(0);
    await expect(ambassadorPage.getByText("Create your ambassador code")).toBeVisible();
    await expect(ambassadorPage.getByText("Share a post or story")).toBeVisible();
    await expect(ambassadorPage.getByText("Create an original post or story")).toBeVisible();
    await expect(ambassadorPage.getByRole("heading", { name: "Change password" })).toHaveCount(0);
    await expect(ambassadorPage.getByRole("link", { name: "Organizer sign in" })).toHaveCount(0);
    await ambassadorPage.getByRole("button", { name: "Create your ambassador code" }).click();
    const codeDialog = ambassadorPage.getByRole("dialog", { name: "Set your ambassador code" });
    await codeDialog.getByPlaceholder("YOURCODE").fill(code);
    await codeDialog.getByRole("button", { name: "Save code" }).click();
    await expect(ambassadorPage.getByText(code, { exact: true })).toBeVisible({ timeout: 15000 });
    await expect(ambassadorPage.getByText("0 points", { exact: true })).toBeVisible();

    const changedCode = `${code}B`;
    await ambassadorPage.getByRole("button", { name: "Change code" }).click();
    const changeDialog = ambassadorPage.getByRole("dialog", { name: "Change your ambassador code" });
    await changeDialog.getByPlaceholder("YOURCODE").fill(changedCode);
    await changeDialog.getByRole("button", { name: "Save new code" }).click();
    await expect(ambassadorPage.getByText(changedCode, { exact: true })).toBeVisible({ timeout: 15000 });
    await expect(ambassadorPage.getByText(code, { exact: true })).toHaveCount(0);

    await ambassadorPage.getByRole("button", { name: "Add an activity" }).click();
    const addActivity = ambassadorPage.getByRole("dialog", { name: "Add an activity" });
    await addActivity.getByLabel("Screenshot").setInputFiles({
      name: "share.png",
      mimeType: "image/png",
      buffer: PROOF_PNG,
    });
    await addActivity.getByPlaceholder("https://").fill(`https://example.com/e2e-${stamp}`);
    await addActivity.getByRole("button", { name: "Submit for review" }).click();
    await expect(ambassadorPage.getByText("5 points waiting for review", { exact: true })).toBeVisible({
      timeout: 15000,
    });
    await expect(
      ambassadorPage.locator("li").filter({ hasText: "Share a post or story" }).getByText("Waiting", { exact: true }),
    ).toBeVisible();
    await expect(ambassadorPage.getByText("Share of an official post", { exact: true })).toBeVisible();

    await ambassadorPage.getByRole("button", { name: "Add an activity" }).click();
    await addActivity.getByLabel("Activity").selectOption("OWN_POST");
    await addActivity.getByLabel("Screenshot").setInputFiles({
      name: "original.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
        "base64",
      ),
    });
    await addActivity.getByPlaceholder("https://").fill(`https://example.com/e2e-original-${stamp}`);
    await addActivity.getByRole("button", { name: "Submit for review" }).click();
    await expect(ambassadorPage.getByText("20 points waiting for review", { exact: true })).toBeVisible({
      timeout: 15000,
    });
    await expect(ambassadorPage.getByText("Own post about the event", { exact: true })).toBeVisible();

    await organizerPage.reload();
    const action = organizerPage.locator("li").filter({ hasText: name }).filter({
      hasText: "Share of an official post",
    });
    await expect(action.getByRole("img", { name: `Screenshot from ${name}` })).toBeVisible({
      timeout: 15000,
    });
    await action.getByRole("button", { name: "Approve" }).click();
    await expect(action.getByRole("button", { name: "Approve" })).toHaveCount(0, { timeout: 15000 });

    await ambassadorPage.reload();
    await expect(ambassadorPage.getByText("5 points", { exact: true })).toBeVisible({
      timeout: 15000,
    });
    await expect(
      ambassadorPage.locator("li").filter({ hasText: "Share a post or story" }).getByText("Done", { exact: true }),
    ).toBeVisible();
    await expect(ambassadorPage.getByText("15 points waiting for review", { exact: true })).toBeVisible();
    await expect(ambassadorPage.getByText("5 points waiting for review", { exact: true })).toHaveCount(0);

    await ambassadorPage.getByRole("button", { name: "Română" }).click();
    await expect(ambassadorPage.getByRole("heading", { name: `Salut, ${name}` })).toBeVisible();
    await expect(ambassadorPage.getByRole("heading", { name: "Primii pași" })).toBeVisible();
    await expect(ambassadorPage.getByText("5 puncte", { exact: true })).toBeVisible();
    await expect
      .poll(async () => (await ambassadorContext.cookies()).find((cookie) => cookie.name === "app-locale")?.value)
      .toBe("ro");
    expect((await ambassadorContext.cookies()).some((cookie) => cookie.name === "ambassador-lang")).toBe(false);
    await ambassadorPage.getByRole("button", { name: "English" }).click();
    await expect(ambassadorPage.getByRole("heading", { name: `Hello, ${name}` })).toBeVisible();
    await expect
      .poll(async () => (await ambassadorContext.cookies()).find((cookie) => cookie.name === "app-locale")?.value)
      .toBe("en");

    await ambassadorPage.getByRole("button", { name: "Sign out" }).click();
    await expect(ambassadorPage).toHaveURL(/\/ambassador\/login/, { timeout: 15000 });

    await ambassadorContext.close();
    await organizerContext.close();
  });

  test("remembers the language choice across ambassador pages and the organizer app", async ({
    page,
  }) => {
    await page.goto("/ambassador/login");
    await expect(page.getByRole("heading", { name: "Ambassador sign in" })).toBeVisible();
    await page.getByRole("button", { name: "Română" }).click();
    await expect(page.getByRole("heading", { name: "Autentificare ambasador" })).toBeVisible();

    await signInOrganizer(page);
    await page.goto("/editions");
    await expect(page.getByRole("heading", { name: "Ediții" })).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.getByRole("heading", { name: "Editions" })).toBeVisible();

    await page.goto("/ambassador/login");
    await expect(page.getByRole("heading", { name: "Ambassador sign in" })).toBeVisible();
    await page.getByRole("button", { name: "Română" }).click();
    await expect(page.getByRole("heading", { name: "Autentificare ambasador" })).toBeVisible();

    await page.goto("/editions");
    await expect(page.getByRole("heading", { name: "Ediții" })).toBeVisible({ timeout: 15000 });
  });

  test("rejects a bad ambassador password and keeps organizer pages closed", async ({ page }) => {
    await page.goto("/ambassador/login");
    await page.getByLabel("Email").fill("missing-ambassador@test.local");
    await page.getByLabel("Password").fill("wrongpassword");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Invalid email or password.")).toBeVisible({
      timeout: 15000,
    });

    await page.goto("/ambassadors");
    await expect(page).toHaveURL(/\/login/);
  });
});
