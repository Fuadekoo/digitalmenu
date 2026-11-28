/**
 * Development seed data. Safe to run any number of times:
 *   npm run db:seed
 * Existing records are matched by their unique fields and updated instead of
 * duplicated. Demo orders/feedback/promotions are only added to empty tables.
 */
import "dotenv/config";
import { hashPassword } from "../lib/password";
import prisma from "../lib/db";

const ADMIN = {
  username: "System Admin",
  phone: process.env.SEED_ADMIN_PHONE || "0910737199",
  password: process.env.SEED_ADMIN_PASSWORD || "admin@1234",
  clientPassCode: "2090",
};

async function seedAdmin() {
  // Always store a bcrypt hash, never the plain password.
  const password = await hashPassword(ADMIN.password);
  const existing = await prisma.user.findUnique({ where: { phone: ADMIN.phone } });

  // Don't fail if another account already owns the passcode.
  const passcodeOwner = await prisma.user.findUnique({ where: { clientPassCode: ADMIN.clientPassCode } });
  const clientPassCode =
    !passcodeOwner || passcodeOwner.phone === ADMIN.phone ? ADMIN.clientPassCode : existing?.clientPassCode ?? null;

  await prisma.user.upsert({
    where: { phone: ADMIN.phone },
    // Re-running the seed resets the dev admin's password so you can always sign in.
    update: { password, role: "admin", isActive: true, clientPassCode },
    create: { username: ADMIN.username, phone: ADMIN.phone, password, role: "admin", clientPassCode },
  });
  console.log(`✔ admin ${existing ? "updated" : "created"} (phone ${ADMIN.phone})`);
}

async function seedWaiters() {
  const waiters = [
    { name: "Ali", phone: "0911000001" },
    { name: "Sara", phone: "0911000002" },
  ];
  const result = [];
  for (const w of waiters) {
    result.push(await prisma.waiters.upsert({ where: { phone: w.phone }, update: {}, create: w }));
  }
  console.log(`✔ ${result.length} waiters`);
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
