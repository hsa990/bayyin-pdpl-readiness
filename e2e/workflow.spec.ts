import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

async function pdfText(path: string) {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const doc = await getDocument({ data: new Uint8Array(await readFile(path)), verbosity: 0 }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const content = await (await doc.getPage(i)).getTextContent();
    pages.push(content.items.map((x) => ("str" in x ? x.str : "")).join(" "));
  }
  return { pages: doc.numPages, text: pages.join(" ").replace(/\s+/g, " ") };
}

const nav = (page: Page, name: string) => page.getByRole("navigation", { name: "Demo sections" }).getByRole("link", { name }).click();

test("a visitor can complete the assessment workflow end to end", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  // Open the demo from the landing page.
  await page.goto("/en");
  await page.getByRole("link", { name: "Explore the live demo" }).first().click();
  await expect(page).toHaveURL(/\/en\/demo$/);
  await expect(page.getByText("8 open findings, 2 overdue actions")).toBeVisible();

  // Edit an answer.
  await page.goto("/en/demo/assessment?q=RSK-01");
  await expect(page.getByText("Not answered").first()).toBeVisible();
  await page.getByRole("radio", { name: "Yes" }).check();
  await page.getByLabel("Notes from the organization").fill("Assessed before the loyalty launch.");

  // A yes without evidence cannot be cleared by the reviewer.
  const conclusion = page.getByLabel("Conclusion");
  await expect(conclusion.locator("option", { hasText: "No gap noted" })).toHaveCount(0);

  // Link evidence, then review it.
  await page.getByRole("button", { name: "Link evidence" }).click();
  await page.getByRole("button", { name: "Link Retention schedule (draft)" }).click();
  await page.getByLabel("Does the linked evidence support the answer?").selectOption("supports");
  await conclusion.selectOption("no-gap");
  await expect(page.getByRole("main").getByText("Supported by evidence").last()).toBeVisible();

  // Changing the answer withdraws the review that described it.
  await page.getByRole("radio", { name: "Partially" }).check();
  await expect(conclusion).toHaveValue("pending");
  await conclusion.selectOption("needs-clarification");

  // Raise and edit a finding.
  await page.getByRole("button", { name: "Raise a finding" }).click();
  const findingForm = page.getByRole("dialog", { name: "New finding" });
  await findingForm.getByRole("button", { name: "Save" }).click();
  await expect(findingForm.getByText("Enter a title.")).toBeVisible();
  await findingForm.getByLabel("Title").fill("Impact assessment lacks approval");
  await findingForm.getByLabel("Reason for the priority").fill("Loyalty data covers every customer.");
  await findingForm.getByRole("button", { name: "Save" }).click();
  await page.getByRole("link", { name: "Impact assessment lacks approval" }).click();
  await expect(page.getByRole("heading", { name: "Impact assessment lacks approval" })).toBeVisible();

  // Create a remediation action from it.
  await page.locator("details[open]").getByRole("button", { name: "Add an action" }).click();
  const actionForm = page.getByRole("dialog", { name: "New action" });
  await actionForm.getByLabel("Action", { exact: true }).fill("Get the assessment approved");
  await actionForm.getByLabel("Owner").fill("Reem");
  await actionForm.getByLabel("Due date").fill("2020-01-01");
  await actionForm.getByRole("button", { name: "Save" }).click();

  // An action closes only with proof and confirmation.
  await nav(page, "Remediation");
  const row = page.getByRole("row", { name: /Get the assessment approved/ });
  await expect(row.getByText("Overdue")).toBeVisible();
  await row.getByRole("combobox").selectOption("review");
  await row.getByRole("button", { name: /Confirm as reviewer/ }).click();
  const closing = page.getByRole("dialog", { name: "Edit action" });
  await expect(closing.getByText("Describe what was done or attach a document before confirming.")).toBeVisible();
  await closing.getByLabel("What was done").fill("Signed by the director.");
  await closing.getByRole("button", { name: "Confirm as reviewer" }).click();
  await expect(row.getByText("Done", { exact: true })).toBeVisible();
  await expect(row.getByText("Overdue")).toHaveCount(0);

  // Everything survives a reload.
  await page.reload();
  await expect(row.getByText("Done", { exact: true })).toBeVisible();
  await page.getByText("Board", { exact: true }).click();
  await expect(page.getByRole("heading", { name: "Get the assessment approved" })).toBeVisible();
  await page.goto("/en/demo/assessment?q=RSK-01");
  await expect(page.getByLabel("Notes from the organization")).toHaveValue("Assessed before the loyalty launch.");
  await page.getByText("History", { exact: true }).click();
  await expect(page.getByText("Review cleared because the answer or evidence changed")).toBeVisible();

  // The report and its PDF show the change.
  await nav(page, "Report");
  await expect(page.getByRole("article").getByText("Impact assessment lacks approval").first()).toBeVisible();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  const file = await downloading;
  expect(file.suggestedFilename()).toMatch(/^bayyin-readiness-report-en-.*\.pdf$/);
  const pdf = await pdfText(await file.path());
  expect(pdf.text).toContain("Impact assessment lacks approval");
  expect(pdf.text).toContain("Get the assessment approved");
  expect(pdf.text).toContain("20 of 20 questions were answered");
  expect(pdf.text).toContain("not legal advice");
  expect(pdf.text).toContain(`Page ${pdf.pages} of ${pdf.pages}`);
  expect(pdf.pages).toBeGreaterThan(4);

  // Reset restores the original.
  await page.getByRole("button", { name: "Demo data" }).click();
  await page.getByRole("button", { name: /^Reset demo/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Reset demo" }).click();
  await expect(page.getByRole("article").getByText("Impact assessment lacks approval")).toHaveCount(0);
  await nav(page, "Dashboard");
  await expect(page.getByText("8 open findings, 2 overdue actions")).toBeVisible();
  expect(errors).toEqual([]);
});

test("the Arabic PDF is produced with embedded Arabic text", async ({ page }) => {
  await page.goto("/ar/demo/report");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "تنزيل PDF" }).click();
  const pdf = await pdfText(await (await downloading).path());
  expect(pdf.text).toMatch(/[\u0600-\u06FF\uFB50-\uFEFF]{3,}/);
  expect(pdf.pages).toBeGreaterThan(4);
});

test("not applicable needs an explanation", async ({ page }) => {
  await page.goto("/en/demo/assessment?q=TRF-01");
  await page.getByRole("radio", { name: "Not applicable" }).check();
  await expect(page.getByText("An explanation is required.")).toBeVisible();
  await expect(page.getByRole("main").getByText("Explanation needed").last()).toBeVisible();
  await page.getByLabel("Why does this not apply?").fill("No data leaves the Kingdom.");
  await expect(page.getByText("An explanation is required.")).toHaveCount(0);
});

test("files are checked, kept locally, previewed as text and removable", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") outside.push(`${r.method()} ${r.url()}`);
  });
  await page.goto("/en/demo/evidence");
  const input = page.getByLabel("Add a file");
  await input.setInputFiles({ name: "page.html", mimeType: "text/html", buffer: Buffer.from("<b>x</b>") });
  await expect(page.getByText("That file type is not accepted.")).toBeVisible();
  await input.setInputFiles({ name: "fake.png", mimeType: "image/png", buffer: Buffer.from("not an image") });
  await expect(page.getByText("does not match its extension")).toBeVisible();

  const payload = `<img src=x onerror="document.title='owned'"> plain note`;
  await input.setInputFiles({ name: "../../note.txt", mimeType: "text/plain", buffer: Buffer.from(payload) });
  const sheet = page.getByRole("dialog", { name: "note.txt" });
  await expect(sheet.getByText(payload)).toBeVisible();
  await expect(page).not.toHaveTitle("owned");
  await page.reload();
  await page.getByRole("button", { name: "note.txt" }).click();
  await expect(sheet.getByText("plain note")).toBeVisible();
  await sheet.getByRole("button", { name: "Remove" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("button", { name: "note.txt" })).toHaveCount(0);
  expect(outside).toEqual([]);
});

test("export and import round-trip, and bad files change nothing", async ({ page }) => {
  await page.goto("/en/demo/organization");
  await page.getByLabel("Organization name").fill("Edited Store");
  await page.getByRole("button", { name: "Demo data" }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: /^Export assessment/ }).click();
  const path = await (await downloading).path();
  const exported = await readFile(path, "utf8");

  const input = page.getByLabel("Import assessment", { exact: true });
  await input.setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from("{oops") });
  await expect(page.getByText("The file is not readable JSON.")).toBeVisible();
  const broken = JSON.parse(exported) as { state: { responses: { answer: string }[] } };
  broken.state.responses[0]!.answer = "certainly";
  await input.setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(broken)) });
  await expect(page.getByText("responses.0.answer")).toBeVisible();

  const good = exported.replaceAll("Edited Store", "Imported Store");
  await input.setInputFiles({ name: "good.json", mimeType: "application/json", buffer: Buffer.from(good) });
  await expect(page.getByText("Assessment imported")).toBeVisible();
  await expect(page.getByRole("banner").getByText("Imported Store")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("banner").getByText("Imported Store")).toBeVisible();
});
