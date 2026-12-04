import { expect, test } from "@playwright/test";

test("explores the handover and asks both assistants in two languages", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Receiving", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Start here", level: 2 })).toBeVisible();

  const launcher = page.getByRole("button", { name: "Ask Shiksha" });
  await launcher.click();
  await page.getByRole("button", { name: "Share a card", exact: true }).click();
  await expect(page.getByRole("log")).toContainText("six-character code");
  await page.getByRole("button", { name: "Classroom coach" }).click();
  await page.getByRole("textbox", { name: "Ask a question" }).fill("What do the statuses mean?");
  await page.getByRole("button", { name: "Send question" }).click();
  await expect(page.getByRole("log")).toContainText("there is no assessment");
  await page.keyboard.press("Escape");
  await expect(launcher).toBeFocused();

  await page.getByRole("combobox", { name: "Language" }).selectOption("mr");
  await page.getByRole("button", { name: "शिक्षाला विचारा" }).click();
  await expect(page.getByRole("log")).toContainText("मूल्यमापन झालेले नाही");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
