/**
 * Development seed data. Safe to run any number of times:
 *   npm run db:seed
 * Existing records are matched by their unique fields and updated instead of
 * duplicated. Demo orders/feedback/promotions are only added to empty tables.
 */
import "dotenv/config";
import { hashPassword } from "../lib/password";
import prisma from "../lib/db";
import { SYSTEM_ROLES } from "../lib/permissions";
import { syncRbac } from "../lib/services/rbac-sync";

const ADMIN = {
  username: "System Admin",
  phone: process.env.SEED_ADMIN_PHONE || "0910737199",
  password: process.env.SEED_ADMIN_PASSWORD || "admin@1234",
};

/** Demo waiters (users with the "waiter" role). They sign in with this password. */
const WAITER_PASSWORD = process.env.SEED_WAITER_PASSWORD || "waiter@1234";
const WAITERS = [
  { username: "Ali", phone: "0911000001" },
  { username: "Sara", phone: "0911000002" },
];

async function seedRbac() {
  await syncRbac();
  console.log(`✔ roles & permissions (${SYSTEM_ROLES.map((r) => r.name).join(", ")})`);
}

async function seedOrganization() {
  const existing = await prisma.organization.findFirst();
  if (existing) return console.log("• organization exists, kept");
  await prisma.organization.create({
    data: {
      id: "org_default",
      name: "Digital Menu Hotel",
      tagline: "Fresh food, served fast",
      phone: "+251 900 000 000",
      address: "Bole Road",
      city: "Addis Ababa",
      country: "Ethiopia",
      openingHours: "Mon–Sun 7:00–23:00",
      bankName: "Commercial Bank of Ethiopia",
      bankAccountName: "Digital Menu Hotel",
      bankAccountNumber: "1000000000000",
      clientPassCode: "2090",
    },
  });
  console.log("✔ organization (QR passcode 2090)");
}

async function seedAdmin() {
  const existing = await prisma.user.findUnique({ where: { phone: ADMIN.phone } });
  // Always store a bcrypt hash, never the plain password.
  const password = await hashPassword(ADMIN.password);
  await prisma.user.upsert({
    where: { phone: ADMIN.phone },
    // Re-running the seed resets the dev admin password so you can always sign in.
    update: { password, roleId: "role_admin", isActive: true },
    create: { username: ADMIN.username, phone: ADMIN.phone, password, roleId: "role_admin" },
  });
  console.log(`✔ admin ${existing ? "updated" : "created"} (phone ${ADMIN.phone})`);
}

async function seedWaiters() {
  const password = await hashPassword(WAITER_PASSWORD);
  const result = [];
  for (const w of WAITERS) {
    const existing = await prisma.user.findUnique({ where: { phone: w.phone } });
    result.push(
      existing
        ? // Waiters migrated from the old table have no password yet: give them the demo one.
          existing.password
          ? existing
          : await prisma.user.update({ where: { id: existing.id }, data: { password } })
        : await prisma.user.create({ data: { ...w, password, roleId: "role_waiter" } })
    );
  }
  console.log(`✔ ${result.length} waiters (password for new ones: ${WAITER_PASSWORD})`);
  return result;
}

async function seedTables(waiterIds: string[]) {
  const tables = [
    { name: "Table 1", tNumber: 1, waiterId: waiterIds[0] },
    { name: "Table 2", tNumber: 2, waiterId: waiterIds[1] },
    { name: "Table 3", tNumber: 3, waiterId: waiterIds[0] },
  ];
  for (const t of tables) {
    // Existing tables keep their current name/waiter.
    await prisma.table.upsert({ where: { tNumber: t.tNumber }, update: {}, create: t });
  }
  console.log(`✔ ${tables.length} tables`);
}

async function seedMenu() {
  const menu: Record<string, { name: string; description: string; photo: string; price: number; quantity: number; discount?: number; isFeatured?: boolean }[]> = {
    Pizza: [
      { name: "Margherita Pizza", description: "Classic cheese pizza", photo: "/pizza1.jpg", price: 10.99, quantity: 100, isFeatured: true },
      { name: "Pepperoni Pizza", description: "Pepperoni and cheese", photo: "/pizza2.jpg", price: 12.99, quantity: 100, discount: 10 },
    ],
    Drinks: [
      { name: "Coke", description: "Chilled soft drink", photo: "/coke.jpg", price: 2.5, quantity: 200 },
      { name: "Water", description: "Bottled water", photo: "/water.jpg", price: 1.5, quantity: 200 },
    ],
  };

  let created = 0;
  for (const [cname, products] of Object.entries(menu)) {
    const category = await prisma.productCategory.upsert({ where: { cname }, update: {}, create: { cname } });
    for (const p of products) {
      const exists = await prisma.product.findFirst({ where: { name: p.name }, select: { id: true } });
      if (exists) continue;
      await prisma.product.create({ data: { ...p, categoryId: category.id } });
      created++;
    }
  }
  console.log(`✔ menu (${created} new products)`);
}

async function seedPromotions() {
  if ((await prisma.promotion.count()) > 0) return console.log("• promotions exist, skipped");
  await prisma.promotion.createMany({
    data: [
      { title: "Summer Special", description: "Get 20% off on all pizzas!", photo: "/promo-summer.jpg" },
      { title: "Drink Deal", description: "Buy 2 drinks, get 1 free.", photo: "/promo-drinks.jpg" },
      { title: "Welcome Offer", description: "Free dessert for new guests.", photo: "/promo-welcome.jpg" },
    ],
  });
  console.log("✔ promotions");
}

async function seedFeedback() {
  if ((await prisma.feedBack.count()) > 0) return console.log("• feedback exists, skipped");
  await prisma.feedBack.createMany({
    data: [
      { clientName: "Guest 1", phone: "0911222333", message: "Great service!", rate: 5 },
      { clientName: "Guest 2", phone: "0911444555", message: "Pizza was delicious.", rate: 4 },
    ],
  });
  console.log("✔ feedback");
}

async function seedDemoOrders() {
  if ((await prisma.order.count()) > 0) return console.log("• orders exist, skipped demo orders");

  const [table1, table2] = await Promise.all([
    prisma.table.findUnique({ where: { tNumber: 1 } }),
    prisma.table.findUnique({ where: { tNumber: 2 } }),
  ]);
  const byName = async (name: string) => prisma.product.findFirst({ where: { name } });
  const [pizza, pepperoni, coke, water] = await Promise.all(
    ["Margherita Pizza", "Pepperoni Pizza", "Coke", "Water"].map(byName)
  );

  const demo = [
    { table: table1, lines: [[pizza, 2], [coke, 1]] as const },
    { table: table2, lines: [[pepperoni, 1], [water, 3]] as const },
  ];
  for (const { table, lines } of demo) {
    if (!table || lines.some(([p]) => !p)) continue;
    const items = lines.map(([p, quantity]) => ({ productId: p!.id, quantity, price: p!.price }));
    await prisma.order.create({
      data: {
        tableId: table.id,
        totalPrice: Math.round(items.reduce((s, i) => s + i.price * i.quantity, 0) * 100) / 100,
        status: "pending",
        createdBy: "seed",
        orderItems: { create: items },
      },
    });
  }
  console.log("✔ demo orders");
}

async function main() {
  await seedRbac();
  await seedOrganization();
  await seedAdmin();
  const waiters = await seedWaiters();
  await seedTables(waiters.map((w) => w.id));
  await seedMenu();
  await seedPromotions();
  await seedFeedback();
  await seedDemoOrders();
  console.log("\nSeed complete. Sign in with:", ADMIN.phone, "/", ADMIN.password);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
