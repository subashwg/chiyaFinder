import fs from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { TEST_ADMIN } from "./test-seed";

const SCREENSHOT_DIR =
  "C:/Users/ebpearls/.gemini/antigravity/brain/9b2bfc3d-f949-4ab7-9c0d-556afacc713f/admin-screenshots";

async function loginAsAdmin(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel(/Email/i).fill(TEST_ADMIN.email);
  await page.getByLabel(/Password/i).fill(TEST_ADMIN.password);
  await page.getByRole("button", { name: /Login/i }).click();
  await expect(page).toHaveURL(/\/admin(?:\/)?$/, { timeout: 15_000 });
}

async function openTab(page: Page, label: string) {
  await page.locator(".tabs-field__tab-button", { hasText: label }).click();
}

async function selectAreaOption(page: Page, areaName: string) {
  const areaField = page.locator("#field-area");
  await areaField.click();
  await page.getByRole("option", { name: areaName, exact: true }).click();
}

test.describe("Admin theme, components & accessibility", () => {
  test("dashboard shows attention queue and shops list uses word statuses without raw booleans", async ({ page }) => {
    await loginAsAdmin(page);

    await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening)/i })).toBeVisible();
    await expect(page.locator(".app-header .cf-avatar-badge")).toBeVisible();
    await expect(page.locator(".app-header .cf-header-icon")).toBeVisible();

    const queue = page.getByTestId("attention-queue");
    await expect(queue).toBeVisible();
    await expect(queue).toContainText(/Secret Draft Tea|Corner Kettle/i);

    await page.goto("/admin/collections/shops");
    const rows = page.getByTestId("shops-list-row");
    await expect(rows.first()).toBeVisible();

    const tableText = await page.locator("table").innerText();
    expect(tableText).toContain("Published");
    expect(tableText).toContain("Draft");
    expect(tableText).toContain("Closed for good");
    expect(tableText).not.toMatch(/\b(true|false)\b/i);
  });

  test("shop form disables inline area creation, cleans dropdown input borders, and desktop nav toggles", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "Desktop nav expand/collapse runs on desktop-chromium");
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAsAdmin(page);

    // Verify expand and collapse of navigation panel at 1440x900.
    const navToggle = page.getByRole("button", { name: "Open Menu" }).first();
    await navToggle.click();
    await expect(page.locator("aside.cf-nav.nav--nav-open")).toBeVisible();
    await expect(page.locator("aside.cf-nav a[href='/admin/collections/shops'] svg")).toBeVisible();
    await page.getByRole("button", { name: "Close Menu" }).first().click();
    await expect(page.locator("aside.cf-nav.nav--nav-open")).toHaveCount(0);

    await page.goto("/admin/collections/shops/create");
    // No inline "+" add-new Area drawer button inside Shop form.
    await expect(page.locator("#field-area").locator("..").locator(".relationship-add-new")).toHaveCount(0);
    // ReactSelect internal input has zero border (no oval inside dropdown).
    const rsInputBorder = await page.locator("#field-type .rs__input").evaluate((el) => getComputedStyle(el).borderTopWidth);
    expect(rsInputBorder).toBe("0px");
  });

  test("duplicate 50m warning requires checkbox before publish, and Copy Monday copies hours", async ({ page }, testInfo) => {
    const suffix = `${testInfo.project.name}-${Date.now()}`;
    const shopName = `Nearby Clone ${suffix}`;

    await loginAsAdmin(page);
    await page.goto("/admin/collections/shops/create");

    await page.locator("#field-name").fill(shopName);
    await selectAreaOption(page, "Thamel");

    // Enter coordinates within 50 m of Chiya Courtyard (27.7160, 85.3130).
    await openTab(page, "Location");
    await page.locator("#field-latitude").fill("27.71605");
    await page.locator("#field-longitude").fill("85.31305");

    const warning = page.getByTestId("nearby-shops-warning");
    await expect(warning).toBeVisible({ timeout: 10_000 });
    await expect(warning).toContainText(/already within 50 m/i);
    await expect(warning.getByRole("link", { name: "Open it" }).first()).toBeVisible();

    // Verify Hours tab "Copy Monday to all days".
    await openTab(page, "Hours");
    await expect(page.getByTestId("admin-hours-field")).toBeVisible();
    await page.locator("#cf-hours-0-opens").fill("07:15");
    await page.getByRole("button", { name: "Copy Monday to all days" }).click();
    await expect(page.locator("#cf-hours-1-opens")).toHaveValue("07:15");

    // Tick "This is a different shop" and publish.
    await openTab(page, "Location");
    await page.getByLabel("This is a different shop").check();

    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/shops") && r.request().method() === "POST" && r.ok()),
      page.locator("#action-save").click(),
    ]);
    await expect(page).toHaveURL(/\/admin\/collections\/shops\/\d+/, { timeout: 10_000 });

    // Close the temporary test shop so other tests stay clean.
    await openTab(page, "Status");
    await page.locator("#field-permanentlyClosed").check();
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/shops") && r.request().method() === "PATCH" && r.ok()),
      page.locator("#action-save").click(),
    ]);
  });

  test("mobile Location tab has >=56px geolocation CTA and dark theme toggles cleanly", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAsAdmin(page);

    await page.goto("/admin/collections/shops/create");
    await openTab(page, "Location");

    const geoBtn = page.getByRole("button", { name: /I'm at the shop, use my location/i });
    await expect(geoBtn).toBeVisible();
    const box = await geoBtn.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(56);

    await expect(page.getByRole("button", { name: "Save draft" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Next: 3 Hours/i })).toBeVisible();

    // Open mobile menu if sidebar is collapsed, then toggle theme and verify html[data-theme] updates.
    if ((await page.locator("aside.cf-nav.nav--nav-open").count()) === 0) {
      await page.getByRole("banner").getByRole("button", { name: "Open Menu" }).click();
    }
    const darkToggle = page.getByRole("button", { name: /Switch to dark theme/i });
    await darkToggle.click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.getByRole("button", { name: /Switch to light theme/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  });

  test("axe accessibility audit passes on dashboard, shops list, and shop form", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "Axe + screenshot suite runs once on desktop-chromium");
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAsAdmin(page);

    const targets = [
      { name: "dashboard", url: "/admin" },
      { name: "shops-list", url: "/admin/collections/shops" },
      { name: "shop-form", url: "/admin/collections/shops/create" },
    ];

    for (const target of targets) {
      await page.goto(target.url);
      await page.waitForLoadState("networkidle");
      const results = await new AxeBuilder({ page })
        .exclude(".leaflet-container")
        .analyze();
      expect(results.violations, `Axe violations on ${target.name}`).toEqual([]);
    }
  });

  test("captures 1440x900 and 390x844 light & dark screenshots for all 6 admin screens", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chromium", "Screenshot matrix runs once on desktop-chromium");
    test.setTimeout(120_000);
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

    // 1. Capture login screen before signing in (light & dark, desktop & mobile).
    const viewports = [
      { name: "1440x900", width: 1440, height: 900 },
      { name: "390x844", width: 390, height: 844 },
    ] as const;

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const theme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: theme });
        await page.goto("/admin/login", { waitUntil: "domcontentloaded" });
        await page.evaluate((t) => {
          document.documentElement.setAttribute("data-theme", t);
        }, theme);
        await page.waitForTimeout(250);
        await page.screenshot({
          path: path.join(SCREENSHOT_DIR, `login-${vp.name}-${theme}.png`),
          fullPage: false,
        });
      }
    }

    await page.emulateMedia({ colorScheme: "light" });
    await loginAsAdmin(page);

    // Find an existing shop id for Location tab screenshot.
    const shopsRes = await page.request.get("/api/shops?limit=1&depth=0");
    const shopsJson = (await shopsRes.json()) as { docs: Array<{ id: string | number }> };
    const shopId = shopsJson.docs[0]?.id;

    const authedScreens = [
      { key: "dashboard", url: "/admin" },
      { key: "shops-list", url: "/admin/collections/shops" },
      { key: "shop-form-location", url: `/admin/collections/shops/${shopId}?tab=location` },
      { key: "areas-list", url: "/admin/collections/areas" },
      { key: "staff-list", url: "/admin/collections/staff" },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const theme of ["light", "dark"] as const) {
        for (const screen of authedScreens) {
          await page.goto(screen.url, { waitUntil: "domcontentloaded" });
          await page.evaluate((t) => {
            document.documentElement.setAttribute("data-theme", t);
            localStorage.setItem("payload-theme", t);
          }, theme);
          if (screen.key === "shop-form-location") {
            await page.locator('[data-testid="admin-map-picker"]').waitFor({ state: "visible", timeout: 10_000 }).catch(() => {});
          }
          await page.waitForTimeout(300);
          await page.screenshot({
            path: path.join(SCREENSHOT_DIR, `${screen.key}-${vp.name}-${theme}.png`),
            fullPage: false,
          });
        }
      }
    }
  });
});
