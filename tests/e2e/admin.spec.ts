import { expect, test, type Page } from "@playwright/test";
import { TEST_ADMIN, TEST_EDITOR } from "./test-seed";

async function loginToAdmin(page: Page, email: string, password: string) {
  await page.goto("/admin/login");
  await page.getByLabel(/Email/i).fill(email);
  await page.getByLabel(/Password/i).fill(password);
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

test.describe("Admin workflow & access control", () => {
  test("admin creates a shop with the map picker, publishes it, sees it on public app, and closes it", async ({ page, browser }, testInfo) => {
    const suffix = `${testInfo.project.name === "mobile-chromium" ? "m" : "d"}-${Date.now()}`;
    const shopName = `Map Picker Chiya ${suffix}`;

    await loginToAdmin(page, TEST_ADMIN.email, TEST_ADMIN.password);

    await page.goto("/admin/collections/shops/create");
    await page.locator("#field-name").fill(shopName);
    await selectAreaOption(page, "Thamel");

    // Switch to Location tab and click the Leaflet map picker to set coordinates.
    await openTab(page, "Location");
    const mapPicker = page.getByTestId("admin-map-picker");
    await expect(mapPicker).toBeVisible();
    await expect(mapPicker.getByText(/OpenStreetMap contributors/)).toBeAttached();

    const container = mapPicker.locator(".leaflet-container");
    await expect(container).toBeVisible();
    await container.click({ position: { x: 150, y: 150 } });

    const latInput = page.locator("#field-latitude");
    const lngInput = page.locator("#field-longitude");
    await expect.poll(async () => Number(await latInput.inputValue())).toBeGreaterThan(26);
    await expect.poll(async () => Number(await lngInput.inputValue())).toBeGreaterThan(80);
    const pickedLat = Number(await latInput.inputValue());
    const pickedLng = Number(await lngInput.inputValue());

    // Publish the shop and wait for the POST /api/shops response.
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/shops") && r.request().method() === "POST" && r.ok()),
      page.getByRole("button", { name: /Publish changes/i }).click(),
    ]);

    // Fresh public visitor at the picked coordinates sees the shop nearest-first with Get directions.
    const visitor1 = await browser.newContext({
      geolocation: { latitude: pickedLat, longitude: pickedLng },
      permissions: ["geolocation"],
    });
    const pub1 = await visitor1.newPage();
    await pub1.goto("/");
    const firstRow = pub1.getByTestId("shop-row").first();
    await expect(firstRow).toContainText(shopName);
    const dirHref = await firstRow.getByRole("link", { name: /^Get directions to / }).getAttribute("href");
    expect(dirHref).toContain(`destination=${pickedLat.toFixed(4)}`);
    await visitor1.close();

    // Now mark it permanently closed in admin and wait for PATCH /api/shops.
    await page.goto("/admin/collections/shops");
    await page.getByRole("link", { name: shopName }).click();
    await openTab(page, "Status");
    await page.locator("#field-permanentlyClosed").check();
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/shops") && r.request().method() === "PATCH" && r.ok()),
      page.getByRole("button", { name: /Publish changes/i }).click(),
    ]);

    // Fresh public visitor no longer sees the closed shop.
    const visitor2 = await browser.newContext({
      geolocation: { latitude: pickedLat, longitude: pickedLng },
      permissions: ["geolocation"],
    });
    const pub2 = await visitor2.newPage();
    await pub2.goto("/");
    await expect(pub2.getByTestId("shop-row").first()).toBeVisible();
    await expect(pub2.getByText(shopName)).toHaveCount(0);
    await visitor2.close();
  });

  test("admin creates a shop with manual coordinates and publishes it", async ({ page, context }, testInfo) => {
    const suffix = `${testInfo.project.name === "mobile-chromium" ? "m" : "d"}-${Date.now()}`;
    const shopName = `Manual Coord Cafe ${suffix}`;
    const manualLat = 27.71541;
    const manualLng = 85.31231;

    await loginToAdmin(page, TEST_ADMIN.email, TEST_ADMIN.password);

    await page.goto("/admin/collections/shops/create");
    await page.locator("#field-name").fill(shopName);
    await selectAreaOption(page, "Thamel");

    await openTab(page, "Location");
    await page.locator("#field-latitude").fill(String(manualLat));
    await page.locator("#field-longitude").fill(String(manualLng));

    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/shops") && r.request().method() === "POST" && r.ok()),
      page.getByRole("button", { name: /Publish changes/i }).click(),
    ]);

    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: manualLat, longitude: manualLng });
    await page.goto("/");
    await expect(page.getByTestId("shop-row").first()).toContainText(shopName);

    // Clean up by closing this test shop so subsequent tests see clean nearby results.
    await page.goto("/admin/collections/shops");
    await page.getByRole("link", { name: shopName }).click();
    await openTab(page, "Status");
    await page.locator("#field-permanentlyClosed").check();
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/shops") && r.request().method() === "PATCH" && r.ok()),
      page.getByRole("button", { name: /Publish changes/i }).click(),
    ]);
  });

  test("drafts and permanently closed shops are never exposed publicly via REST or GraphQL", async ({ request }) => {
    const searchRes = await request.get("/api/places/search?q=Secret+Draft");
    expect(searchRes.status()).toBe(200);
    expect((await searchRes.json()).places).toEqual([]);

    const restDraft = await request.get("/api/shops?where[name][equals]=Secret+Draft+Tea");
    expect(restDraft.status()).toBe(200);
    expect((await restDraft.json()).docs).toEqual([]);

    const restClosed = await request.get("/api/shops?where[name][equals]=Old+Closed+Stall");
    expect(restClosed.status()).toBe(200);
    expect((await restClosed.json()).docs).toEqual([]);

    const gql = await request.post("/api/graphql", {
      data: {
        query: "{ Shops(draft: true) { docs { name _status permanentlyClosed } } }",
      },
    });
    expect(gql.status()).toBe(200);
    const gqlJson = (await gql.json()) as { data?: { Shops?: { docs?: Array<{ name: string }> } } };
    const names = (gqlJson.data?.Shops?.docs ?? []).map((d) => d.name);
    expect(names).not.toContain("Secret Draft Tea");
    expect(names).not.toContain("Old Closed Stall");
  });

  test("editor cannot reach staff management, create staff, or delete shops", async ({ page }) => {
    await loginToAdmin(page, TEST_EDITOR.email, TEST_EDITOR.password);

    // Editor cannot create new staff or see other staff records via API.
    const staffList = await page.request.get("/api/staff");
    expect(staffList.status()).toBe(200);
    const staffJson = (await staffList.json()) as { docs: Array<{ email: string }> };
    expect(staffJson.docs.map((d) => d.email)).toEqual([TEST_EDITOR.email]);

    const createStaff = await page.request.post("/api/staff", {
      data: { name: "Rogue Admin", email: "rogue@chiya.test", password: "Password123!", role: "admin" },
    });
    expect(createStaff.status()).toBe(403);

    // Editor cannot delete any shop.
    const shopsRes = await page.request.get("/api/shops?limit=1");
    const shopsJson = (await shopsRes.json()) as { docs: Array<{ id: string | number }> };
    const targetId = shopsJson.docs[0]?.id;
    expect(targetId).toBeDefined();
    const deleteRes = await page.request.delete(`/api/shops/${targetId}`);
    expect(deleteRes.status()).toBe(403);

    // Navigating directly to staff create screen shows permission denial.
    await page.goto("/admin/collections/staff/create");
    await expect(page.getByText(/not allowed|unauthorized/i).first()).toBeVisible({ timeout: 10_000 });
  });
});
