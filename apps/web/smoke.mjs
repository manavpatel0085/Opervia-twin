import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 140));
  });
  const find = (t) => p.getByText(t, { exact: true }).first();
  const click = (t) => find(t).click();
  const has = (t) => find(t).waitFor();
  const nav = (t) => p.locator('aside a[title="' + t + '"]').click();
  await p.goto("http://localhost:3000");
  await p.locator(".tag").nth(2).click();
  await has("Virtual server");
  await click("2D");
  await has("3D");
  await click("3D");
  await p.getByTitle("Zoom in").click();
  await p.getByTitle("Reset camera").click();
  console.log("Resource selection and camera controls passed");
  await click("Design");
  await p.getByPlaceholder("Search services").fill("iam");
  await p
    .locator(".resource")
    .dragTo(p.locator("canvas"), { targetPosition: { x: 390, y: 180 } });
  await p.getByLabel("Name", { exact: true }).fill("Test role");
  await p.getByLabel("Connect to").selectOption("demo-2");
  await p.getByTitle("Undo").click();
  assert.equal(await p.getByTitle("Disconnect", { exact: true }).count(), 0);
  await p.getByTitle("Redo").click();
  await p.getByTitle("Disconnect", { exact: true }).waitFor();
  await p.reload();
  await click("Design");
  await p.locator(".tag").filter({ hasText: "Test role" }).waitFor();
  console.log(
    "Library, drag and drop, edits, connections, undo, redo and persistence passed",
  );
  await click("Simulation");
  await click("Simulate outage");
  await p.locator(".bad").nth(2).waitFor({ state: "attached" });
  assert.equal(await p.locator(".bad").count(), 3);
  await click("Reset simulation");
  await p.locator(".bad").first().waitFor({ state: "detached" });
  assert.equal(await p.locator(".bad").count(), 0);
  console.log("Simulation and recovery passed");
  await nav("DevOps Automation");
  await p.getByLabel("Workflow scenario").selectOption("fail");
  await click("Run demo");
  await has("Failed");
  await p.getByLabel("Workflow scenario").selectOption("pass");
  await click("Run demo");
  await p.getByText(/GET \/health/).waitFor();
  await nav("Security & Monitoring");
  await click("EC2 · Public SSH access");
  await p.locator("details[open]").getByRole("button", {name:"Mark reviewed"}).click();
  await has("Security findings · 1 open");
  await nav("Cost Intelligence");
  await p.getByLabel("Limit in USD").fill("80");
  await p.getByText(/Over budget/).waitFor();
  const [file] = await Promise.all([
    p.waitForEvent("download"),
    click("Export CSV"),
  ]);
  assert.equal(file.suggestedFilename(), "opervia-demo.csv");
  console.log(
    "Deployment failure and success, security review, budget and CSV passed",
  );
  await nav("Overview");
  await has("Monthly spend");
  await nav("Documentation");
  await has("Design a draft");
  await p.setViewportSize({ width: 390, height: 844 });
  await click("Open twin");
  await p.locator(".tag").first().click();
  await has("Content delivery");
  await p.getByTitle("Close panel").click();
  await click("Design");
  await p.getByTitle("Toggle resources").click();
  await p.locator(".resource").filter({ hasText: "IAM" }).click();
  await p.getByLabel("Name", { exact: true }).waitFor();
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= 390));
  console.log("Dashboard, docs, mobile inspection and editing passed");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
