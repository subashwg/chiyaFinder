import { expect, test, type Page } from "@playwright/test";

// All shops are seeded via Payload local API into an isolated test PostgreSQL database.
const THAMEL = { latitude: 27.7154, longitude: 85.3123 };

/** Parses "180 m" or "1.2 km" from a row's distance plate into metres. */
async function rowDistancesM(page: Page): Promise<number[]> {
  const plates = await page.getByTestId("shop-row").evaluateAll((rows) =>
    rows.map((row) => {
      const plate = row.querySelector("button > span");
      return (plate?.textContent ?? "").replace(/away/, "").trim();
    }),
  );
  return plates.map((text) => {
    const m = /^([\d.,]+)\s*(m|km)$/.exec(text.replace(/\s+/g, " "));
    if (!m) throw new Error(`Unexpected distance text: "${text}"`);
    const value = Number(m[1]!.replace(/,/g, ""));
    return m[2] === "km" ? value * 1000 : value;
  });
}

test.describe("location granted", () => {
  test.use({ geolocation: THAMEL, permissions: ["geolocation"] });

  test("lists nearby shops, nearest first, and says so", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("status-line")).toHaveText("Within 2 km of you");
    await expect(page.getByTestId("shop-row").first()).toBeVisible();

    const distances = await rowDistancesM(page);
    expect(distances.length).toBeGreaterThan(3);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
    expect(Math.max(...distances)).toBeLessThanOrEqual(2000);

    // No pre-permission screen once the browser already allows location.
    await expect(page.getByTestId("permission-prompt")).toHaveCount(0);
    // Draft and permanently closed shops must never appear publicly.
    await expect(page.getByText("Secret Draft Tea")).toHaveCount(0);
    await expect(page.getByText("Old Closed Stall")).toHaveCount(0);
  });

  test("widening the distance brings in farther shops", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("shop-row").first()).toBeVisible();
    const before = await page.getByTestId("shop-row").count();

    await page.getByRole("button", { name: /^Filters/ }).click();
    await page.getByLabel("Distance").fill("6000");
    await expect(page.getByTestId("status-line")).toHaveText("Within 6 km of you");
    await expect.poll(() => page.getByTestId("shop-row").count()).toBeGreaterThan(before);
  });

  test("selecting a row highlights it and its map pin, and picking a pin highlights the row", async ({ page }) => {
    await page.goto("/");
    const rows = page.getByTestId("shop-row");
    await expect(rows.first()).toBeVisible();

    await rows.nth(1).getByRole("button").first().click();
    await expect(rows.nth(1)).toHaveAttribute("data-selected", "true");
    await expect(page.locator('[data-testid="map-pin"][data-selected="true"]')).toHaveCount(1);

    const name = await rows.nth(2).getByTestId("shop-name").innerText();
    await page.getByRole("button", { name: new RegExp(`^${name}, `) }).dispatchEvent("click");
    await expect(rows.nth(2)).toHaveAttribute("data-selected", "true");
    await expect(rows.nth(1)).toHaveAttribute("data-selected", "false");
  });

  test("filters narrow the list and the empty state offers a way out", async ({ page }) => {
    await page.goto("/");
    const rows = page.getByTestId("shop-row");
    await expect(rows.first()).toBeVisible();
    const all = await rows.count();

    await page.getByRole("button", { name: "Open now", exact: true }).click();
    await expect.poll(() => rows.count()).toBeLessThan(all);

    await page.getByRole("button", { name: /^Filters/ }).click();
    await page.getByRole("group", { name: "Price" }).getByText("Budget", { exact: true }).click();
    // Search a term that matches nothing with these filters, or open rated path: clear filters restores all.
    await page.getByRole("searchbox", { name: "Search tea shops" }).fill("bouddha");
    await expect(page.getByTestId("empty-state")).toBeVisible();

    await page.getByRole("button", { name: "Clear search" }).click();
    await page.getByRole("button", { name: "Clear filters" }).first().click();
    await expect.poll(() => rows.count()).toBe(all);
  });
});

test.describe("search", () => {
  test.use({ geolocation: THAMEL, permissions: ["geolocation"] });

  test("finds shops by name or tag and updates the status line", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("shop-row").first()).toBeVisible();

    await page.getByRole("searchbox", { name: "Search tea shops" }).fill("bubble tea");
    await expect(page.getByTestId("status-line")).toHaveText("Results for “bubble tea” near you");
    await expect(page.getByTestId("shop-row")).toHaveCount(1);
    await expect(page.getByTestId("shop-name")).toHaveText("Boba Leaf");

    await page.getByRole("button", { name: "Clear search" }).click();
    await expect(page.getByTestId("status-line")).toHaveText("Within 2 km of you");
  });

  test("shows an empty state when nothing matches", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("searchbox", { name: "Search tea shops" }).fill("zzzzqq");
    await expect(page.getByTestId("empty-state")).toBeVisible();
  });
});

test.describe("location denied", () => {
  test("explains, then falls back to the town", async ({ page }) => {
    await page.goto("/");
    const prompt = page.getByTestId("permission-prompt");
    await expect(prompt).toBeVisible();
    await expect(prompt.getByRole("heading", { name: "Find chiya near you" })).toBeVisible();

    await prompt.getByRole("button", { name: "Use my location" }).click();
    await expect(page.getByTestId("banner-denied")).toBeVisible();
    await expect(page.getByTestId("status-line")).toHaveText("Popular in Kathmandu");
    await expect(page.getByTestId("shop-row").first()).toBeVisible();
    await expect(page.getByTestId("shop-row").first().getByText("Distance unknown")).toBeAttached();
  });

  test("lets the person skip location and pick another area", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Browse Kathmandu instead" }).click();
    await expect(page.getByTestId("shop-row").first()).toBeVisible();
    await expect(page.getByTestId("banner-skipped")).toBeVisible();

    await page.getByLabel("Area").selectOption("Patan");
    await expect(page.getByTestId("status-line")).toHaveText("Popular in Patan");
    await expect(page.getByTestId("shop-row").first()).toBeVisible();
  });
});

test.describe("far from town", () => {
  test.use({ geolocation: { latitude: 28.2096, longitude: 83.9856 }, permissions: ["geolocation"] });

  test("still shows shops near the person, and offers the town", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("banner-far")).toContainText("from Kathmandu");
    await expect(page.getByTestId("shop-row").first()).toBeVisible();
    await page.getByRole("button", { name: "Browse Kathmandu instead" }).click();
    await expect(page.getByTestId("status-line")).toHaveText("Popular in Kathmandu");
  });
});

test.describe("directions hand-off", () => {
  test.use({ geolocation: THAMEL, permissions: ["geolocation"] });

  test("the Get directions link points at the shop in Google Maps", async ({ page }) => {
    await page.goto("/");
    const first = page.getByTestId("shop-row").first();
    await expect(first).toBeVisible();

    const link = first.getByRole("link", { name: /^Get directions to / });
    const href = await link.getAttribute("href");
    expect(href).toMatch(
      /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=27\.\d+,85\.\d+&travelmode=walking$/,
    );
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);
  });

  test("the detail view repeats the same destination, with today's hours", async ({ page }) => {
    await page.goto("/");
    const first = page.getByTestId("shop-row").first();
    const rowHref = await first.getByRole("link", { name: /^Get directions to / }).getAttribute("href");

    await first.getByRole("button", { name: /^Details for / }).click();
    const detail = page.getByTestId("shop-detail");
    await expect(detail).toBeVisible();
    await expect(detail.getByText("Today")).toBeVisible();
    await expect(detail.getByRole("link", { name: /^Get directions to / })).toHaveAttribute("href", rowHref!);

    await detail.getByRole("button", { name: "Back to results" }).click();
    await expect(page.getByTestId("shop-detail")).toHaveCount(0);
    await expect(page.getByTestId("shop-row").first()).toBeVisible();
  });

  test("shows View on Google Maps only when googleMapsLink is present", async ({ page }) => {
    await page.goto("/");
    const rows = page.getByTestId("shop-row");
    await expect(rows.first()).toBeVisible();

    await rows.filter({ hasText: "Chiya Courtyard" }).getByRole("button", { name: /^Details for / }).click();
    const detail = page.getByTestId("shop-detail");
    const mapsLink = detail.getByRole("link", { name: /on Google Maps$/ });
    await expect(mapsLink).toHaveAttribute("href", "https://maps.app.goo.gl/chiyaCourtyard");
    await detail.getByRole("button", { name: "Back to results" }).click();

    await rows.filter({ hasText: "Corner Kettle" }).getByRole("button", { name: /^Details for / }).click();
    await expect(detail.getByRole("link", { name: /on Google Maps$/ })).toHaveCount(0);
  });
});

test.describe("directions on an iPhone", () => {
  test.use({
    geolocation: THAMEL,
    permissions: ["geolocation"],
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
  });

  test("opens Apple Maps first and offers Google Maps as an alternative", async ({ page }) => {
    await page.goto("/");
    const first = page.getByTestId("shop-row").first();
    const apple = first.getByRole("link", { name: /^Get directions to / });
    await expect(apple).toHaveAttribute("href", /^https:\/\/maps\.apple\.com\/\?daddr=27\.\d+,85\.\d+&dirflg=w$/);

    await first.getByRole("button", { name: /^Details for / }).click();
    const google = page.getByTestId("shop-detail").getByRole("link", { name: /in Google Maps$/ });
    await expect(google).toHaveAttribute("href", /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/);
  });
});

test.describe("failure and empty states", () => {
  test.use({ geolocation: THAMEL, permissions: ["geolocation"] });

  test("a server error shows what happened and recovers on retry", async ({ page }) => {
    let fail = true;
    await page.route("**/api/places/nearby**", (route) =>
      fail
        ? route.fulfill({
            status: 502,
            contentType: "application/json",
            body: JSON.stringify({ error: { code: "UPSTREAM_ERROR", message: "Could not load tea shops right now." } }),
          })
        : route.continue(),
    );
    await page.goto("/");
    const error = page.getByTestId("error-state");
    await expect(error).toBeVisible();
    await expect(error).toContainText("Could not load tea shops right now.");

    fail = false;
    await error.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByTestId("shop-row").first()).toBeVisible();
  });

  test("going offline is announced", async ({ page, context }) => {
    await page.goto("/");
    await expect(page.getByTestId("shop-row").first()).toBeVisible();
    await context.setOffline(true);
    await expect(page.getByText("You're offline. Results may be out of date.")).toBeVisible();
    await context.setOffline(false);
    await expect(page.getByText("You're offline.")).toHaveCount(0);
  });

  test("shows 'No tea shops here yet' when there are no published shops and centres map on town", async ({ page }) => {
    await page.route("**/api/places/nearby**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          source: "cms",
          center: { lat: 27.7172, lng: 85.324 },
          places: [],
          areas: [],
        }),
      }),
    );
    await page.goto("/");
    const empty = page.getByTestId("empty-state");
    await expect(empty).toBeVisible();
    await expect(empty.getByRole("heading", { name: "No tea shops here yet" })).toBeVisible();
    await expect(page.getByTestId("map-pin")).toHaveCount(0);
  });
});

test("the page has one h1 and a labelled search field", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("ChiyaFinder");
  await expect(page.getByRole("searchbox", { name: "Search tea shops" })).toBeVisible();
});

test.describe("Leaflet map and tile fallback", () => {
  test.use({ geolocation: THAMEL, permissions: ["geolocation"] });

  test("renders Leaflet map with OpenStreetMap attribution and falls back to schematic map if tiles fail", async ({ page }) => {
    await page.goto("/");
    const map = page.getByTestId("leaflet-map");
    await expect(map).toBeVisible();
    await expect(map.getByText(/OpenStreetMap contributors/)).toBeAttached();

    await page.route("https://tile.openstreetmap.org/**", (route) => route.abort());
    await page.goto("/");
    await expect(page.getByTestId("schematic-map")).toBeVisible();
  });
});

test.describe("rating controls", () => {
  test.use({ geolocation: THAMEL, permissions: ["geolocation"] });

  test("hides rating filter and Top rated sort when every shop has rating: null", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByTestId("shop-row").first()).toBeVisible();
    await expect(page.getByLabel("Sort by")).toHaveCount(0);

    await page.getByRole("button", { name: /^Filters/ }).click();
    await expect(page.getByRole("group", { name: "Rating" })).toHaveCount(0);
    await expect(page.getByRole("group", { name: "Price" })).toBeVisible();
  });

  test("shows rating filter and Top rated sort when shops have ratings", async ({ page }) => {
    await page.route("**/api/places/nearby**", async (route) => {
      const response = await route.fetch();
      const json = await response.json();
      json.places = json.places.map((p: Record<string, unknown>, idx: number) => ({
        ...p,
        rating: idx === 0 ? 4.8 : 3.9,
        ratingCount: 50,
      }));
      await route.fulfill({ response, json });
    });

    await page.goto("/");
    await expect(page.getByTestId("shop-row").first()).toBeVisible();
    await expect(page.getByLabel("Sort by")).toBeVisible();
    await page.getByRole("button", { name: /^Filters/ }).click();
    await expect(page.getByRole("group", { name: "Rating" })).toBeVisible();
  });
});
