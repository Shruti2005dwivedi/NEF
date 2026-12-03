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
  await expect(page.getByRole("link", { name: "Open review" }).first()).toBeVisible();
});
