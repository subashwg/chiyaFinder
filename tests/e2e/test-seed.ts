import type { Payload } from "payload";
import { SHOP_DAYS } from "../../src/lib/constants";
import { assertSafeTestDatabase } from "../../src/lib/test-db-guard";

const openAllWeek = SHOP_DAYS.map((day) => ({
  day,
  closed: false,
  opens: "00:00",
  closes: "23:59",
  closesNextDay: false,
}));

const closedAllWeek = SHOP_DAYS.map((day) => ({
  day,
  closed: true,
  opens: "",
  closes: "",
  closesNextDay: false,
}));

export const TEST_ADMIN = {
  email: "admin@chiya.test",
  password: "AdminPass123!",
  name: "Test Admin",
} as const;

export const TEST_EDITOR = {
  email: "editor@chiya.test",
  password: "EditorPass123!",
  name: "Test Editor",
} as const;

export async function seedTestDatabase(payload: Payload): Promise<void> {
  assertSafeTestDatabase(process.env.TEST_DATABASE_URI || process.env.DATABASE_URI, {
    realDatabaseUri: process.env.DATABASE_URI,
    allowTestSeed: process.env.ALLOW_TEST_SEED,
  });

  const existingStaff = await payload.count({ collection: "staff", overrideAccess: true });
  if (existingStaff.totalDocs > 0) {
    return;
  }

  // First staff created automatically becomes admin.
  await payload.create({
    collection: "staff",
    data: {
      name: TEST_ADMIN.name,
      email: TEST_ADMIN.email,
      password: TEST_ADMIN.password,
      role: "admin",
    },
    overrideAccess: true,
  });

  await payload.create({
    collection: "staff",
    data: {
      name: TEST_EDITOR.name,
      email: TEST_EDITOR.email,
      password: TEST_EDITOR.password,
      role: "editor",
    },
    overrideAccess: true,
  });

  const areaNames = ["Thamel", "Lazimpat", "Patan", "Bouddha", "Lakeside"];
  const areaIds = new Map<string, number>();
  for (const name of areaNames) {
    const area = await payload.create({
      collection: "areas",
      data: {
        name,
        slug: name.toLowerCase(),
      },
      overrideAccess: true,
    });
    areaIds.set(name, Number(area.id));
  }

  const shops = [
    {
      name: "Chiya Courtyard",
      slug: "chiya-courtyard-thamel",
      type: "tea_shop" as const,
      area: areaIds.get("Thamel")!,
      addressText: "Thamel Chowk Lane",
      description: "Freshly brewed cardamom tea in brass kettles.",
      latitude: 27.7160,
      longitude: 85.3130,
      googleMapsLink: "https://maps.app.goo.gl/chiyaCourtyard",
      phone: "+977 980 111 0001",
      website: "https://example.com",
      priceLevel: "budget" as const,
      tags: [{ tag: "chiya" }, { tag: "masala" }],
      featured: true,
      permanentlyClosed: false,
      _status: "published" as const,
      openingHours: openAllWeek,
    },
    {
      name: "Corner Kettle",
      slug: "corner-kettle-thamel",
      type: "tea_shop" as const,
      area: areaIds.get("Thamel")!,
      addressText: "North Alley",
      description: "Small neighbourhood tea stall.",
      latitude: 27.7178,
      longitude: 85.3148,
      googleMapsLink: null,
      priceLevel: "budget" as const,
      tags: [{ tag: "chiya" }, { tag: "milk tea" }],
      featured: false,
      permanentlyClosed: false,
      _status: "published" as const,
      openingHours: openAllWeek,
    },
    {
      name: "Spiced Cup",
      slug: "spiced-cup-lazimpat",
      type: "cafe" as const,
      area: areaIds.get("Lazimpat")!,
      addressText: "Lazimpat Main Road",
      description: "Spiced masala tea and light snacks.",
      latitude: 27.7210,
      longitude: 85.3180,
      googleMapsLink: "https://www.google.com/maps/place/Spiced+Cup/@27.721,85.318,17z",
      priceLevel: "mid-range" as const,
      tags: [{ tag: "masala" }, { tag: "cafe" }],
      featured: true,
      permanentlyClosed: false,
      _status: "published" as const,
      openingHours: openAllWeek,
    },
    {
      name: "Boba Leaf",
      slug: "boba-leaf-lazimpat",
      type: "cafe" as const,
      area: areaIds.get("Lazimpat")!,
      addressText: "Mall Courtyard",
      description: "Iced bubble tea and milk tea.",
      latitude: 27.7235,
      longitude: 85.3205,
      googleMapsLink: null,
      priceLevel: "mid-range" as const,
      tags: [{ tag: "bubble" }, { tag: "tea" }],
      featured: false,
      permanentlyClosed: false,
      _status: "published" as const,
      openingHours: openAllWeek,
    },
    {
      name: "Resting Pot",
      slug: "resting-pot-thamel",
      type: "tea_shop" as const,
      area: areaIds.get("Thamel")!,
      addressText: "West Lane",
      description: "Closed on test schedule.",
      latitude: 27.7190,
      longitude: 85.3165,
      googleMapsLink: null,
      priceLevel: "budget" as const,
      tags: [{ tag: "chiya" }],
      featured: false,
      permanentlyClosed: false,
      _status: "published" as const,
      openingHours: closedAllWeek,
    },
    {
      name: "Patan Pottery Tea",
      slug: "patan-pottery-tea-patan",
      type: "tea_shop" as const,
      area: areaIds.get("Patan")!,
      addressText: "Mangal Bazar",
      description: "Matka chiya served in clay cups.",
      latitude: 27.6730,
      longitude: 85.3250,
      googleMapsLink: null,
      priceLevel: "budget" as const,
      tags: [{ tag: "chiya" }, { tag: "matka" }],
      featured: true,
      permanentlyClosed: false,
      _status: "published" as const,
      openingHours: openAllWeek,
    },
    {
      name: "Bouddha Stupa Brew",
      slug: "bouddha-stupa-brew-bouddha",
      type: "cafe" as const,
      area: areaIds.get("Bouddha")!,
      addressText: "Stupa Circle",
      description: "Single-origin Himalayan orthodox tea.",
      latitude: 27.7215,
      longitude: 85.3620,
      googleMapsLink: null,
      priceLevel: "pricey" as const,
      tags: [{ tag: "specialty" }, { tag: "tea" }],
      featured: true,
      permanentlyClosed: false,
      _status: "published" as const,
      openingHours: openAllWeek,
    },
    {
      name: "Lakeside Brew",
      slug: "lakeside-brew-lakeside",
      type: "tea_shop" as const,
      area: areaIds.get("Lakeside")!,
      addressText: "Lakeside Road, Pokhara",
      description: "Morning tea by the lake.",
      latitude: 28.2096,
      longitude: 83.9856,
      googleMapsLink: null,
      priceLevel: "budget" as const,
      tags: [{ tag: "chiya" }],
      featured: true,
      permanentlyClosed: false,
      _status: "published" as const,
      openingHours: openAllWeek,
    },
    {
      name: "Secret Draft Tea",
      slug: "secret-draft-tea-thamel",
      type: "tea_shop" as const,
      area: areaIds.get("Thamel")!,
      addressText: "Hidden Draft Alley",
      description: "Unpublished draft.",
      latitude: 27.7155,
      longitude: 85.3124,
      googleMapsLink: null,
      priceLevel: "budget" as const,
      tags: [{ tag: "chiya" }],
      featured: false,
      permanentlyClosed: false,
      _status: "draft" as const,
      openingHours: openAllWeek,
    },
    {
      name: "Old Closed Stall",
      slug: "old-closed-stall-thamel",
      type: "tea_shop" as const,
      area: areaIds.get("Thamel")!,
      addressText: "Old Street",
      description: "Permanently closed shop.",
      latitude: 27.7156,
      longitude: 85.3125,
      googleMapsLink: null,
      priceLevel: "budget" as const,
      tags: [{ tag: "chiya" }],
      featured: false,
      permanentlyClosed: true,
      _status: "published" as const,
      openingHours: openAllWeek,
    },
  ];

  for (const data of shops) {
    await payload.create({
      collection: "shops",
      data,
      draft: data._status === "draft",
      overrideAccess: true,
    });
  }
}
