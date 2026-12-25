import { chromium } from "playwright";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const b = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--enable-unsafe-swiftshader"],
});
const page = await b.newPage({ viewport: { width: 1440, height: 920 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 200));
});
page.setDefaultTimeout(18000);
const find = (t) => page.getByText(t, { exact: true }).first();
const click = (t) => find(t).click();
const goto = async (r) => {
  await page.goto("http://localhost:3000/" + r);
  await page.waitForTimeout(700);
};
const shot = async (name) => {
  await page.waitForTimeout(1600);
  await page.screenshot({ path: "../../docs/screenshots/" + name + ".png" });
};
const label = (t) => page.getByLabel(t, { exact: true });
try {
  await goto(""); await page.locator(".tag").first().waitFor(); await shot("home");
  await goto("register");
  const email = randomUUID() + "@example.org",
    pass = randomUUID();
  await label("Your name").fill("Demo Owner");
  await label("Workspace name").fill("Cloud Studio");
  await label("Email").fill(email);
  await label("Password").fill(pass);
  await page.locator("form button").first().click();
  await click("Sign out");
  await label("Email").fill(email);
  await label("Password").fill(pass);
  await page.locator("form button").click();
  await find("Monthly spend").waitFor();
  console.log("Registration and login passed");
  await shot("overview");
  await goto("twin?mode=design");
  await page.getByTitle("Save workspace version").click();
  await page.getByText(/saved version/).waitFor();
  await page.getByTitle("Design tools").click();
  await page.getByText(/My architecture · v1/).click();
  await shot("design");
  console.log("Version save and load passed");
  await goto("incidents");
  await label("Title").fill("Test incident");
  await label("Assignee").last().fill("On-call");
  await click("Create incident");
  await page.getByText(/Test incident · Open/).click();
  await page
    .locator("details[open] textarea")
    .fill("Investigating request timeout");
  await page.locator("details[open] button").click();
  await page.getByText(/Investigating request timeout/).waitFor();
  await goto("reports");
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    click("PDF"),
  ]);
  assert.equal(file.suggestedFilename(), "resources.pdf");
  await goto("assistant");
  await click("Review costs");
  await page.getByText(/Recorded spend/).waitFor();
  console.log("Incident timeline, assistant and report passed");
  for (const path of [
    "security",
    "cost",
    "monitoring",
    "connections",
    "team",
    "resources",
    "logs",
    "automation",
    "docker",
    "audit",
    "support",
    "notifications",
    "docs",
    "devops",
  ]) {
    await goto(path);
    assert.equal(await page.locator("main h2").count(), 1, path);
    if (["security", "cost", "devops"].includes(path)) await shot(path);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await goto("overview");
  await shot("phone");
  assert(
    await page.evaluate(() => document.documentElement.scrollWidth <= 390),
  );
  await goto("settings");
  await page.locator("select[name=theme]").selectOption("Dark");await click("Save settings");await page.locator(".darkTheme").waitFor();
  page.once("dialog", (d) => d.accept("DELETE account"));
  await click("Delete account");
  await page.waitForURL("**/login");
  assert.deepEqual(errors, []);
  console.log("Route sweep, phone width and test account deletion passed");
} catch (e) {
  console.log(errors);
  await page.screenshot({ path: "/workspace/scratch/error.png" });
  throw e;
} finally {
  await b.close();
}
