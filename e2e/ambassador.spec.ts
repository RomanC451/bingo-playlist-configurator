import { expect, test } from "@playwright/test";
import bcrypt from "bcryptjs";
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

    await ambassadorPage.goto("/ambassador/overview");
    await expect(ambassadorPage).toHaveURL(/\/ambassador\/login$/);

    await ambassadorPage.goto("/ambassador");
    await expect(ambassadorPage.getByRole("heading", { name: "Devino ambasador Bingo Muzical" })).toBeVisible();
    await expect(ambassadorPage.getByRole("link", { name: "Intră în cont" })).toBeVisible();
    await ambassadorPage.getByRole("link", { name: "Cere acces" }).click();
    await expect(ambassadorPage).toHaveURL(/\/ambassador\/register$/);
    await expect(ambassadorPage.getByRole("heading", { name: "Devino ambasador", exact: true })).toBeVisible();
    await expect(ambassadorPage.getByRole("button", { name: "Română" })).toHaveCount(0);
    await expect(ambassadorPage.getByRole("button", { name: "English" })).toHaveCount(0);
    await ambassadorPage.getByLabel("Nume").fill(name);
    await ambassadorPage.getByLabel("Email").fill(email);
    await ambassadorPage.getByLabel("Parolă").fill("testpassword123");
    await ambassadorPage.getByRole("button", { name: "Cere acces" }).click();
    await expect(ambassadorPage.getByRole("heading", { name: `Salut, ${name}` })).toBeVisible({
      timeout: 15000,
    });
    await expect(ambassadorPage).toHaveURL(/\/ambassador\/overview$/);
    await expect(
      ambassadorPage.getByText("Înscrierea ta așteaptă confirmarea echipei de organizare."),
    ).toBeVisible();
    await expect(ambassadorPage.getByRole("heading", { name: "Primii pași" })).toHaveCount(0);
    await expect(ambassadorPage.getByRole("heading", { name: "Change password" })).toHaveCount(0);
    await expect(ambassadorPage.getByRole("button", { name: "Ieși din cont" })).toBeVisible();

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
    await expect(ambassadorPage.getByRole("heading", { name: "Primii pași" })).toBeVisible({
      timeout: 15000,
    });
    await expect(ambassadorPage.getByLabel("Edition")).toHaveCount(0);
    await expect(ambassadorPage.getByText("Edition", { exact: true })).toHaveCount(0);
    await expect(ambassadorPage.getByText("Creează codul de ambasador")).toBeVisible();
    await expect(ambassadorPage.getByText("Distribuie o postare sau un story")).toBeVisible();
    await expect(ambassadorPage.getByText("Creează o postare sau un story original")).toBeVisible();
    await expect(ambassadorPage.getByRole("heading", { name: "Change password" })).toHaveCount(0);
    await expect(ambassadorPage.getByRole("link", { name: "Organizer sign in" })).toHaveCount(0);
    await ambassadorPage.getByRole("button", { name: "Creează codul de ambasador" }).click();
    const codeDialog = ambassadorPage.getByRole("dialog", { name: "Setează codul de ambasador" });
    await codeDialog.getByPlaceholder("YOURCODE").fill(code);
    await codeDialog.getByRole("button", { name: "Salvează codul" }).click();
    await expect(ambassadorPage.getByText(code, { exact: true })).toBeVisible({ timeout: 15000 });
    await expect(ambassadorPage.getByText("Punctele tale:", { exact: true })).toBeVisible();
    await expect(ambassadorPage.locator("p.text-4xl")).toHaveText("0");
    await expect(ambassadorPage.getByRole("button", { name: "Change code" })).toHaveCount(0);

    await ambassadorPage.getByRole("button", { name: "Adaugă o activitate" }).click();
    const addActivity = ambassadorPage.getByRole("dialog", { name: "Adaugă o activitate" });
    await addActivity.getByLabel("Captură de ecran").setInputFiles({
      name: "share.png",
      mimeType: "image/png",
      buffer: PROOF_PNG,
    });
    await addActivity.getByPlaceholder("https://").fill(`https://example.com/e2e-${stamp}`);
    await addActivity.getByRole("button", { name: "Trimite spre verificare" }).click();
    await expect(ambassadorPage.getByText("5 puncte în așteptarea verificării", { exact: true })).toBeVisible({
      timeout: 15000,
    });
    await expect(
      ambassadorPage
        .locator("li")
        .filter({ hasText: "Distribuie o postare sau un story" })
        .getByText("În așteptare", { exact: true }),
    ).toBeVisible();
    await expect(ambassadorPage.getByText("Distribuire a unei postări oficiale", { exact: true })).toBeVisible();
    await expect(
      ambassadorPage.getByRole("img", { name: "Captură de ecran pentru Distribuire a unei postări oficiale" }),
    ).toBeVisible();

    await ambassadorPage.getByRole("button", { name: "Adaugă o activitate" }).click();
    await addActivity.getByLabel("Activitate").selectOption("OWN_POST");
    await addActivity.getByLabel("Captură de ecran").setInputFiles({
      name: "original.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
        "base64",
      ),
    });
    await addActivity.getByPlaceholder("https://").fill(`https://example.com/e2e-original-${stamp}`);
    await addActivity.getByRole("button", { name: "Trimite spre verificare" }).click();
    await expect(ambassadorPage.getByText("20 puncte în așteptarea verificării", { exact: true })).toBeVisible({
      timeout: 15000,
    });
    await expect(ambassadorPage.getByText("Postare proprie despre eveniment", { exact: true })).toBeVisible();
    await expect(
      ambassadorPage.getByRole("img", { name: "Captură de ecran pentru Postare proprie despre eveniment" }),
    ).toBeVisible();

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
    await expect(ambassadorPage.locator("p.text-4xl")).toHaveText("5", {
      timeout: 15000,
    });
    await expect(
      ambassadorPage
        .locator("li")
        .filter({ hasText: "Distribuie o postare sau un story" })
        .getByText("Gata", { exact: true }),
    ).toBeVisible();
    await expect(ambassadorPage.getByText("15 puncte în așteptarea verificării", { exact: true })).toBeVisible();
    await expect(ambassadorPage.locator("[data-pending-fill]")).toBeVisible();
    await expect(ambassadorPage.getByText("5 puncte în așteptarea verificării", { exact: true })).toHaveCount(0);

    await expect(ambassadorPage.getByRole("heading", { name: `Salut, ${name}` })).toBeVisible();
    await expect(ambassadorPage.getByRole("heading", { name: "Primii pași" })).toBeVisible();
    await expect(ambassadorPage.getByText("Punctele tale:", { exact: true })).toBeVisible();
    await expect(ambassadorPage.locator("p.text-4xl")).toHaveText("5");
    const tabs = ambassadorPage.getByRole("navigation", { name: "Ambasadori" });
    await tabs.getByRole("link", { name: "Clasament" }).click();
    await expect(ambassadorPage).toHaveURL(/\/ambassador\/ranking$/);
    await expect(ambassadorPage.getByRole("heading", { name: "Clasamentul ambasadorilor" })).toBeVisible({
      timeout: 15000,
    });
    await expect(ambassadorPage.locator("li").filter({ hasText: name }).getByText("Tu", { exact: true })).toBeVisible();
    await expect(
      ambassadorPage.locator("li").filter({ hasText: name }).getByText("15 puncte în așteptarea verificării", { exact: true }),
    ).toBeVisible();
    await tabs.getByRole("link", { name: "Regulament" }).click();
    await expect(ambassadorPage).toHaveURL(/\/ambassador\/rules$/);
    await expect(ambassadorPage.getByRole("heading", { name: "Regulamentul ambasadorilor" })).toBeVisible();
    const participantRule = ambassadorPage.getByText("Participant înscris cu codul", { exact: true });
    await expect(participantRule).toHaveCount(2);
    await expect(participantRule.nth(0)).toBeVisible();
    await expect(participantRule.nth(1)).toBeVisible();
    await expect(ambassadorPage.getByText("40 puncte", { exact: true })).toBeVisible();
    await expect(ambassadorPage.getByText("Susținător", { exact: true })).toBeVisible();
    await tabs.getByRole("link", { name: "Prezentare" }).click();
    await expect(ambassadorPage).toHaveURL(/\/ambassador\/overview$/);
    await expect(ambassadorPage.getByText("Punctele tale:", { exact: true })).toBeVisible();
    await expect(ambassadorPage.getByRole("button", { name: "Română" })).toHaveCount(0);
    await expect(ambassadorPage.getByRole("button", { name: "English" })).toHaveCount(0);
    expect((await ambassadorContext.cookies()).some((cookie) => cookie.name === "ambassador-lang")).toBe(false);

    await ambassadorPage.getByRole("button", { name: "Ieși din cont" }).click();
    await expect(ambassadorPage).toHaveURL(/\/ambassador\/login/, { timeout: 15000 });
    await expect(ambassadorPage.getByRole("heading", { name: "Autentificare ambasador" })).toBeVisible();
    await expect(ambassadorPage.getByRole("button", { name: "Ieși din cont" })).toHaveCount(0);

    await ambassadorContext.close();
    await organizerContext.close();
  });

  test("gives each ambassador screen its own route and keeps browser Back inside the account", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const stamp = Date.now();
    const name = `E2E Routes ${stamp}`;
    const email = `e2e-ambassador-routes-${stamp}@test.local`;
    const password = "testpassword123";
    await prisma.ambassador.create({
      data: {
        name,
        email,
        passwordHash: await bcrypt.hash(password, 12),
        code: `R${String(stamp).slice(-8)}`,
        status: "APPROVED",
      },
    });

    for (const path of ["/ambassador/overview", "/ambassador/ranking", "/ambassador/rules"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/ambassador\/login$/);
    }

    await page.goto("/ambassador");
    await expect(page.getByRole("heading", { name: "Devino ambasador Bingo Muzical" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Cere acces" })).toBeVisible();
    await page.getByRole("link", { name: "Intră în cont" }).click();
    await expect(page).toHaveURL(/\/ambassador\/login$/);
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Parolă").fill(password);
    await page.getByRole("button", { name: "Intră în cont" }).click();
    await expect(page).toHaveURL(/\/ambassador\/overview$/, { timeout: 15000 });
    await expect(page.getByRole("heading", { name: `Salut, ${name}` })).toBeVisible({ timeout: 15000 });

    const tabs = page.getByRole("navigation", { name: "Ambasadori" });
    await expect(tabs.getByRole("link", { name: "Prezentare" })).toHaveAttribute("aria-current", "page");
    await tabs.getByRole("link", { name: "Clasament" }).click();
    await expect(page).toHaveURL(/\/ambassador\/ranking$/);
    await expect(page.getByRole("heading", { name: "Clasamentul ambasadorilor" })).toBeVisible({ timeout: 15000 });
    await expect(tabs.getByRole("link", { name: "Clasament" })).toHaveAttribute("aria-current", "page");
    await tabs.getByRole("link", { name: "Regulament" }).click();
    await expect(page).toHaveURL(/\/ambassador\/rules$/);
    await expect(page.getByRole("heading", { name: "Regulamentul ambasadorilor" })).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/ambassador\/ranking$/);
    await expect(page.getByRole("heading", { name: "Clasamentul ambasadorilor" })).toBeVisible();
    await expect(tabs.getByRole("link", { name: "Clasament" })).toHaveAttribute("aria-current", "page");
    await page.goBack();
    await expect(page).toHaveURL(/\/ambassador\/overview$/);
    await expect(page.getByText("Punctele tale:", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Ieși din cont" })).toBeVisible();
    await page.goForward();
    await expect(page).toHaveURL(/\/ambassador\/ranking$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/ambassador\/overview$/);

    await page.goBack();
    await expect(page).toHaveURL(/\/ambassador$/);
    await expect(page.getByRole("button", { name: "Ieși din cont" })).toBeVisible();
    await page.getByRole("link", { name: "Deschide contul" }).click();
    await expect(page).toHaveURL(/\/ambassador\/overview$/);
    await expect(page.getByText("Punctele tale:", { exact: true })).toBeVisible();

    await page.goto("/ambassador/rules");
    await expect(page.getByRole("heading", { name: "Regulamentul ambasadorilor" })).toBeVisible({ timeout: 15000 });
    await expect(tabs.getByRole("link", { name: "Regulament" })).toHaveAttribute("aria-current", "page");
    await page.goto("/ambassador/login");
    await expect(page).toHaveURL(/\/ambassador\/overview$/);

    await page.getByRole("button", { name: "Ieși din cont" }).click();
    await expect(page).toHaveURL(/\/ambassador\/login$/, { timeout: 15000 });
    await page.goto("/ambassador/ranking");
    await expect(page).toHaveURL(/\/ambassador\/login$/);
  });

  test("keeps ambassador pages in Romanian without changing the organizer language", async ({
    page,
  }) => {
    await page.goto("/ambassador/login");
    await expect(page.getByRole("heading", { name: "Autentificare ambasador" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Română" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "English" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Ieși din cont" })).toHaveCount(0);

    await signInOrganizer(page);
    await page.goto("/editions");
    await expect(page.getByRole("heading", { name: "Editions" })).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: "Română" }).click();
    await expect(page.getByRole("heading", { name: "Ediții" })).toBeVisible();

    await page.goto("/ambassador/login");
    await expect(page.getByRole("heading", { name: "Autentificare ambasador" })).toBeVisible();

    await page.goto("/editions");
    await expect(page.getByRole("heading", { name: "Ediții" })).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.getByRole("heading", { name: "Editions" })).toBeVisible();

    await page.goto("/ambassador/login");
    await expect(page.getByRole("heading", { name: "Autentificare ambasador" })).toBeVisible();

    await page.goto("/editions");
    await expect(page.getByRole("heading", { name: "Editions" })).toBeVisible({ timeout: 15000 });
  });

  test("rejects a bad ambassador password and keeps organizer pages closed", async ({ page }) => {
    await page.goto("/ambassador/login");
    await page.getByLabel("Email").fill("missing-ambassador@test.local");
    await page.getByLabel("Parolă").fill("wrongpassword");
    await page.getByRole("button", { name: "Intră în cont" }).click();
    await expect(page.getByText("Email sau parolă greșită.")).toBeVisible({
      timeout: 15000,
    });

    await page.goto("/ambassadors");
    await expect(page).toHaveURL(/\/login/);
  });
});
