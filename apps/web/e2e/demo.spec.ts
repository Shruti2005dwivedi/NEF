import { expect, test } from "@playwright/test";

test("demo teacher shares and opens a bilingual card", async ({ page, context }, testInfo) => {
  const screenshot = async (target: typeof page, name: string) => {
    if (process.env.E2E_SCREENSHOTS && testInfo.project.name === "desktop") {
      await target.screenshot({
        path: `${process.env.E2E_SCREENSHOTS}/${name}.png`,
        fullPage: true,
        animations: "disabled",
      });
    }
  };
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await screenshot(page, "landing");
  await page.getByRole("button", { name: "Try demo" }).click();
  await expect(page.getByRole("heading", { name: "Hello, Asha" })).toBeVisible();
  await page.getByRole("link", { name: "New handover", exact: true }).click();
  const child = page.getByLabel("Child with guardian consent");
  await expect(child.locator("option").filter({ hasText: "Aman" })).toHaveCount(1);
  await child.selectOption({ label: "Aman" });
  await page.getByRole("button", { name: "Marathi", exact: true }).click();
  await page.getByRole("button", { name: "Save and review" }).click();
  await expect(page.getByRole("heading", { name: "Review the handover" })).toBeVisible();
  await expect(page.getByText("The transcript appears after processing.")).toHaveCount(0);
  await page.getByText("Compare with naive AI summary").click();
  await expect(page.getByRole("heading", { name: "Synthetic summary simulation" })).toBeVisible();
  await expect(page.locator(".transcript")).toContainText("वजाबाकी");
  await screenshot(page, "review");
  await page.getByRole("button", { name: "Approve card" }).click();
  await expect(page.getByRole("heading", { name: "Approved learning card" })).toBeVisible();
  await page.getByRole("button", { name: "Create share link" }).click();
  const open = page.getByRole("link", { name: "Open shared link" });
  await expect(open).toBeVisible();
  const shared = await open.getAttribute("href");
  expect(shared).toBeTruthy();
  const code = await page.locator(".share-code").textContent();
  expect(code).toHaveLength(6);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  const pdf = await downloadPromise;
  expect(pdf.suggestedFilename()).toBe("learning-card.pdf");

  const receiver = await context.newPage();
  receiver.on("pageerror", (error) => errors.push(error.message));
  await receiver.goto(shared!);
  await expect(receiver.getByRole("heading", { name: "Start here" })).toBeVisible();
  await expect(receiver.getByRole("heading", { name: "Suggested first activity" })).toBeVisible();
  await receiver.getByLabel("Card language").selectOption("both");
  await expect(receiver.locator(".card-preview [lang=mr]").first()).toBeVisible();
  await receiver.getByLabel("Card language").selectOption("en");
  await screenshot(receiver, "start-here");
  await receiver.getByRole("button", { name: "I used this" }).click();
  await expect(receiver.getByRole("button", { name: "Marked as used" })).toBeDisabled();
  await receiver.getByLabel("What did you observe?").fill("Tried counting with counters.");
  await receiver.getByRole("button", { name: "Send follow-up" }).click();
  await expect(receiver.getByRole("status").filter({ hasText: "Follow-up added" })).toBeVisible();

  await receiver.goto("/scan");
  await receiver.getByLabel("Six-character card code").fill(code!);
  await receiver.getByRole("button", { name: "Open card", exact: true }).click();
  await expect(receiver.getByRole("heading", { name: "Start here" })).toBeVisible();
  expect(await receiver.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
    true,
  );
  await page.getByRole("button", { name: "Revoke link" }).click();
  await receiver.reload();
  await expect(receiver.getByRole("heading", { name: "Card unavailable" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("queues a typed note through an offline reload and syncs it", async ({ page, context }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Try demo" }).click();
  await expect(page.getByRole("heading", { name: "Hello, Asha" })).toBeVisible();
  await page.getByRole("link", { name: "New handover", exact: true }).click();
  await expect(
    page.getByLabel("Child with guardian consent").locator("option").filter({ hasText: "Meera" }),
  ).toHaveCount(1);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (navigator.serviceWorker.controller) return;
    await new Promise<void>((resolve) =>
      navigator.serviceWorker.addEventListener("controllerchange", () => resolve(), { once: true }),
    );
  });
  await context.setOffline(true);
  await page.reload();
  await page.getByLabel("Child with guardian consent").selectOption({ label: "Meera" });
  await page.getByRole("button", { name: "Type instead" }).click();
  await page
    .getByLabel("Teacher note")
    .fill("She does counting objects on her own. We haven't tried subtraction.");
  await page.getByRole("button", { name: "Save and review" }).click();
  await expect(page.getByText("1 waiting to sync")).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByText("1 waiting to sync")).toHaveCount(0);
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "Open review" }).first().click();
  await expect(page.locator(".transcript")).toContainText("We haven't tried subtraction.");
});

test("checks app installation metadata, locale, and recording controls", async ({
  page,
  context,
}) => {
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Privacy and your choices" })).toBeVisible();
  const manifest = await page.request.get("/manifest.webmanifest");
  expect(await manifest.json()).toMatchObject({
    display: "standalone",
    icons: expect.arrayContaining([
      expect.objectContaining({ sizes: "192x192" }),
      expect.objectContaining({ sizes: "512x512" }),
    ]),
  });
  await page.getByRole("combobox", { name: "Language" }).selectOption("mr");
  await expect(page.locator("html")).toHaveAttribute("lang", "mr");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "mr");
  await page.getByRole("combobox", { name: "भाषा" }).selectOption("en");
  await page.goto("/");
  await page.getByRole("checkbox", { name: "Demo mode" }).click();
  await expect(page.getByRole("heading", { name: "Hello, Asha" })).toBeVisible();
  await page.getByRole("link", { name: "New handover", exact: true }).click();
  await context.grantPermissions(["microphone"]);
  await page.getByRole("button", { name: "Record note" }).click();
  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("button", { name: "Resume" }).click();
  await page.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(page.locator("audio")).toHaveAttribute("src", /^blob:/);
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(page.locator("audio")).toHaveCount(0);
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Centre insights" })).toBeVisible();
  await page.getByRole("link", { name: "Evaluation" }).click();
  await expect(page.getByRole("heading", { name: "Synthetic evaluation" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
