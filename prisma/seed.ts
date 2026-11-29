/**
 * Demo seed — safe to run any number of times:   npm run db:seed
 *
 * Creates (or tops up) a complete demo hotel:
 *   roles & permissions · hotel profile with logo · staff for every role
 *   (one-click demo sign-in) · 12 tables with waiters · ~55 menu items with
 *   photos · promotions · payment accounts · reviews · a week of orders with
 *   cash/bank payments and receipts, so the dashboard has real numbers.
 *
 * It never overwrites your own edits: existing records are matched by their
 * unique fields; only empty fields and old placeholder items get filled in.
 */
import "dotenv/config";
import fs from "fs";
import path from "path";
import prisma from "../lib/db";
import { hashPassword } from "../lib/password";
import { SYSTEM_ROLES } from "../lib/permissions";
import { syncRbac } from "../lib/services/rbac-sync";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "../lib/demo";
import { discountedPrice } from "../lib/utils";
import { AREAS, FEEDBACK, MENU, PROMOTIONS, SAMPLE_ACCOUNTS, TABLES, WAITERS } from "./seed-data";
import { isGeneratedFile, seedImage, seedLogo, seedReceipt, type ImageSource } from "./seed-images";

const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || "admin@1234";
const DEMO_ORDER_MARK = "seed-demo";
const UPLOAD_DIR = path.resolve(process.cwd(), "filedata");
const PUBLIC_DIR = path.resolve(process.cwd(), "public");

/** True when a stored photo name points at a file that doesn't exist (old placeholder data). */
function photoMissing(photo: string | null | undefined) {
  if (!photo) return true;
  if (photo.startsWith("/")) return !fs.existsSync(path.join(PUBLIC_DIR, photo));
  return !fs.existsSync(path.join(UPLOAD_DIR, photo));
}

/** Image needs (re)creating: missing, or a fallback card where a photo should be. */
function needsImage(photo: string | null | undefined, source: ImageSource) {
  return photoMissing(photo) || (isGeneratedFile(photo) && !("generate" in source));
}

/** Deterministic pseudo-random numbers, so the demo history is the same every time. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Run async tasks with limited concurrency (image downloads). */
async function pool<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>) {
  const results: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        results[i] = await fn(items[i]);
      }
    })
  );
  return results;
}

const stats = { photo: 0, generated: 0, cache: 0 };
const track = (r: { file: string; from: keyof typeof stats }) => {
  stats[r.from]++;
  return r.file;
};

// ---------------------------------------------------------------------------

async function seedRbac() {
  await syncRbac();
  console.log(`✔ roles & permissions (${SYSTEM_ROLES.map((r) => r.name).join(", ")})`);
}

async function seedOrganization() {
  const existing = await prisma.organization.findFirst();
  const placeholderNames = ["My Hotel", "Digital Menu Hotel"];
  const name = !existing || placeholderNames.includes(existing.name) ? "Addis Garden Hotel" : existing.name;

  const defaults = {
    tagline: "Fresh food, warm coffee, Addis hospitality",
    description:
      "A family-run hotel restaurant serving Ethiopian classics, international favourites and the best buna in town. Order from your table and relax.",
    phone: "+251 11 000 0000",
    email: "hello@addisgarden.example",
    address: "Bole Road, near Edna Mall",
    city: "Addis Ababa",
    country: "Ethiopia",
    openingHours: "Mon–Sun 6:30–23:00",
    telegram: "@addisgardenhotel",
    instagram: "@addisgardenhotel",
  };

  if (!existing) {
    await prisma.organization.create({ data: { id: "org_default", name, clientPassCode: "2090", ...defaults } });
  } else {
    // Only fill in what's empty — never overwrite the hotel's own details.
    const fill = Object.fromEntries(
      Object.entries(defaults).filter(([k]) => !(existing as unknown as Record<string, unknown>)[k])
    );
    await prisma.organization.update({ where: { id: existing.id }, data: { name, ...fill } });
  }

  const org = await prisma.organization.findFirstOrThrow();
  const patch: Record<string, string> = {};
  if (photoMissing(org.logo)) patch.logo = await seedLogo(org.name);
  if (needsImage(org.coverPhoto, { meal: "Lamb Tagine" })) patch.coverPhoto = track(await seedImage("Hotel cover", { meal: "Lamb Tagine" }, { kind: "banner", prefix: "cover" }));
  if (Object.keys(patch).length) await prisma.organization.update({ where: { id: org.id }, data: patch });
  console.log(`✔ hotel profile "${org.name}" (QR passcode ${org.clientPassCode})`);
  return org;
}

async function seedStaff() {
  const adminPassword = await hashPassword(ADMIN_PASSWORD);
  const demoPassword = await hashPassword(DEMO_PASSWORD);
  const admin = DEMO_ACCOUNTS.find((a) => a.key === "admin")!;

  // Admin: re-running the seed resets its password so you can always sign in.
  await prisma.user.upsert({
    where: { phone: admin.phone },
    update: { password: adminPassword, roleId: "role_admin", isActive: true },
    create: { username: admin.username, phone: admin.phone, password: adminPassword, roleId: "role_admin" },
  });

  const others = [
    ...DEMO_ACCOUNTS.filter((a) => a.key !== "admin" && a.key !== "waiter").map((a) => ({ username: a.username, phone: a.phone, role: a.roleName })),
    ...WAITERS.map((w) => ({ ...w, role: "waiter" })),
  ];
  for (const s of others) {
    const existing = await prisma.user.findUnique({ where: { phone: s.phone } });
    if (!existing) {
      await prisma.user.create({ data: { username: s.username, phone: s.phone, password: demoPassword, roleId: `role_${s.role}` } });
    } else if (!existing.password) {
      // Accounts migrated from the old waiters table have no password yet.
      await prisma.user.update({ where: { id: existing.id }, data: { password: demoPassword } });
    }
  }
  console.log(`✔ staff: admin, manager, cashier and ${WAITERS.length} waiters`);
}

async function seedTables() {
  const waiters = await prisma.user.findMany({
    where: { phone: { in: WAITERS.map((w) => w.phone) } },
    select: { id: true, phone: true },
  });
  const ordered = WAITERS.map((w) => waiters.find((u) => u.phone === w.phone)?.id).filter(Boolean) as string[];

  for (const [i, t] of TABLES.entries()) {
    const waiterId = ordered[i % ordered.length] ?? null;
    const existing = await prisma.table.findUnique({ where: { tNumber: t.tNumber } });
    if (!existing) {
      await prisma.table.create({ data: { name: `Table ${t.tNumber}`, tNumber: t.tNumber, roomNumber: AREAS[t.area], waiterId } });
    } else {
      await prisma.table.update({
        where: { id: existing.id },
        data: { ...(!existing.roomNumber && { roomNumber: AREAS[t.area] }), ...(!existing.waiterId && { waiterId }) },
      });
    }
  }
  console.log(`✔ ${TABLES.length} tables across ${AREAS.join(", ")}`);
}

async function seedMenu() {
  let created = 0;
  let refreshed = 0;
  for (const cat of MENU) {
    const existingCat = await prisma.productCategory.findUnique({ where: { cname: cat.name } });
    const catPhoto = needsImage(existingCat?.photo, cat.image)
      ? track(await seedImage(cat.name, cat.image, { subtitle: "Category", prefix: "category" }))
      : existingCat!.photo!;
    const category = existingCat
      ? await prisma.productCategory.update({ where: { id: existingCat.id }, data: { photo: catPhoto } })
      : await prisma.productCategory.create({ data: { cname: cat.name, photo: catPhoto } });

    const photos = await pool(cat.products, 3, async (p) => {
      const existing = await prisma.product.findFirst({ where: { name: p.name } });
      if (existing && !needsImage(existing.photo, p.image)) return null;
      return track(await seedImage(p.name, p.image, { subtitle: cat.name }));
    });

    for (const [i, p] of cat.products.entries()) {
      const data = {
        name: p.name,
        description: p.description,
        price: p.price,
        discount: p.discount ?? 0,
        isFeatured: p.featured ?? false,
        isAvailable: true,
        quantity: 100,
        categoryId: category.id,
      };
      const existing = await prisma.product.findFirst({ where: { name: p.name } });
      if (!existing) {
        await prisma.product.create({ data: { ...data, photo: photos[i]! } });
        created++;
      } else if (photos[i] && photoMissing(existing.photo)) {
        // An old placeholder item without an image: bring it up to date.
        await prisma.product.update({ where: { id: existing.id }, data: { ...data, photo: photos[i]! } });
        refreshed++;
      } else if (photos[i] && photos[i] !== existing.photo) {
        // A real photo is now available instead of the fallback card: swap only the image.
        await prisma.product.update({ where: { id: existing.id }, data: { photo: photos[i]! } });
        refreshed++;
      }
    }
  }
  const total = MENU.reduce((n, c) => n + c.products.length, 0);
  console.log(`✔ menu: ${MENU.length} categories, ${total} items (${created} new, ${refreshed} refreshed)`);
}

async function seedPromotions() {
  for (const p of PROMOTIONS) {
    const existing = await prisma.promotion.findFirst({ where: { title: p.title } });
    if (existing && !needsImage(existing.photo, p.image)) continue;
    const photo = track(await seedImage(p.title, p.image, { kind: "banner", subtitle: "Promotion", prefix: "promo" }));
    if (existing && photo === existing.photo) continue;
    if (existing) await prisma.promotion.update({ where: { id: existing.id }, data: { photo, ...(photoMissing(existing.photo) && { description: p.description }) } });
    else await prisma.promotion.create({ data: { title: p.title, description: p.description, photo } });
  }
  console.log(`✔ ${PROMOTIONS.length} promotions`);
}

async function seedBankAccounts(orgName: string) {
  if ((await prisma.bankAccount.count()) > 0) return console.log("• payment accounts exist, kept");
  await prisma.bankAccount.createMany({
    data: SAMPLE_ACCOUNTS.map((a, i) => ({ ...a, accountName: orgName, sortOrder: i, isActive: true })),
  });
  console.log(`✔ ${SAMPLE_ACCOUNTS.length} sample payment accounts (replace them on Hotel profile)`);
}

async function seedFeedback() {
  let n = 0;
  for (const f of FEEDBACK) {
    if (await prisma.feedBack.findFirst({ where: { message: f.message } })) continue;
    await prisma.feedBack.create({ data: f });
    n++;
  }
  console.log(`✔ reviews (${n} new)`);
}

/** A week of realistic orders, payments and receipts for the dashboard. */
async function seedOrderHistory() {
  if ((await prisma.order.count({ where: { createdBy: DEMO_ORDER_MARK } })) > 0) {
    return console.log("• demo order history exists, kept");
  }
  const rand = rng(2090);
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];

  const [tables, products, accounts, staff] = await Promise.all([
    prisma.table.findMany({ select: { id: true, name: true, waiterId: true } }),
    prisma.product.findMany({ where: { isAvailable: true }, select: { id: true, price: true, discount: true, name: true } }),
    prisma.bankAccount.findMany({ where: { isActive: true }, select: { id: true, bankName: true } }),
    prisma.user.findMany({ where: { isActive: true }, select: { id: true, role: { select: { name: true } } } }),
  ]);
  if (!tables.length || !products.length) return console.log("• no tables/products, skipped order history");
  const cashier = staff.find((s) => s.role.name === "cashier")?.id ?? staff[0].id;
  const overseers = staff.filter((s) => ["admin", "manager", "cashier"].includes(s.role.name)).map((s) => s.id);
  const guestNames = ["Abebe", "Tigist", "Samuel", "Rahel", "Henok", "Bethlehem", "Kidus", "Mahlet", "Natnael", "Eden"];

  let orders = 0;
  let pendingReceipts = 0;
  const now = new Date();

  for (let daysAgo = 6; daysAgo >= 0; daysAgo--) {
    const count = daysAgo === 0 ? 9 : 5 + Math.floor(rand() * 5);
    for (let k = 0; k < count; k++) {
      const day = new Date(now);
      day.setDate(day.getDate() - daysAgo);
      const latestHour = daysAgo === 0 ? Math.max(8, now.getHours()) : 22;
      day.setHours(8 + Math.floor(rand() * (latestHour - 7)), Math.floor(rand() * 60), 0, 0);
      if (day > now) day.setTime(now.getTime() - (k + 1) * 7 * 60_000);

      const table = pick(tables);
      const lines = new Map<string, { productId: string; quantity: number; price: number }>();
      const itemCount = 1 + Math.floor(rand() * 4);
      for (let i = 0; i < itemCount; i++) {
        const p = pick(products);
        const line = lines.get(p.id) ?? { productId: p.id, quantity: 0, price: discountedPrice(p.price, p.discount) };
        line.quantity += 1 + (rand() < 0.25 ? 1 : 0);
        lines.set(p.id, line);
      }
      const items = [...lines.values()];
      const total = Math.round(items.reduce((s, l) => s + l.price * l.quantity, 0) * 100) / 100;

      const byStaff = rand() < 0.3;
      const isLatest = daysAgo === 0 && k >= count - 3;
      const status = isLatest && !byStaff ? "pending" : daysAgo > 0 && rand() < 0.08 ? "rejected" : "confirmed";

      // Payments: older orders are settled; today some are still open.
      type P = { method: string; amount: number; status: string; bankAccountId?: string | null; receiptPhoto?: string | null; reference?: string | null; recordedById?: string | null; verifiedById?: string | null; verifiedAt?: Date | null; createdAt: Date };
      const payments: P[] = [];
      let paymentStatus = "unpaid";
      const paidAt = new Date(day.getTime() + (25 + Math.floor(rand() * 50)) * 60_000);
      // Today: the first two guest orders have a bank receipt waiting for verification.
      const guestReceipt = status === "confirmed" && daysAgo === 0 && !byStaff && pendingReceipts < 2;
      const settle = status === "confirmed" && !guestReceipt && (daysAgo > 0 || rand() < 0.5);

      if (settle || guestReceipt) {
        const bank = accounts.length > 0 && (guestReceipt || rand() < 0.45);
        const account = bank ? pick(accounts) : null;
        const reference = bank ? `FT${day.getTime().toString().slice(-8)}${k}` : null;
        const receiptPhoto = bank
          ? await seedReceipt({
              bank: account!.bankName,
              amount: `${total.toFixed(2)} Br`,
              reference: reference!,
              date: paidAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }),
            })
          : null;
        const recorder = byStaff ? table.waiterId ?? cashier : rand() < 0.5 ? cashier : table.waiterId ?? cashier;
        payments.push({
          method: bank ? "bank_transfer" : "cash",
          amount: total,
          status: guestReceipt ? "pending" : "verified",
          bankAccountId: account?.id ?? null,
          receiptPhoto,
          reference,
          recordedById: guestReceipt ? null : recorder,
          verifiedById: guestReceipt ? null : recorder,
          verifiedAt: guestReceipt ? null : paidAt,
          createdAt: paidAt,
        });
        paymentStatus = guestReceipt ? "pending" : "paid";
        if (guestReceipt) pendingReceipts++;
      }

      const order = await prisma.order.create({
        data: {
          tableId: table.id,
          totalPrice: total,
          status,
          paymentStatus,
          source: byStaff ? "staff" : "qr",
          takenById: byStaff ? table.waiterId : null,
          clientName: byStaff ? pick(guestNames) : null,
          phone: null,
          guestId: byStaff ? null : `guest_demo_${daysAgo}_${k}`,
          createdBy: DEMO_ORDER_MARK,
          createdAt: day,
          orderItems: { create: items.map((l) => ({ ...l, createdAt: day })) },
          payments: { create: payments },
        },
        include: { table: { select: { name: true } } },
      });
      orders++;

      // Today's open items show up in the staff notification bell.
      if (daysAgo === 0 && (status === "pending" || paymentStatus === "pending")) {
        const recipients = [...new Set([...overseers, ...(table.waiterId ? [table.waiterId] : [])])];
        const receipt = paymentStatus === "pending";
        await prisma.notification.createMany({
          data: recipients.map((toUserId) => ({
            title: receipt ? "Bank receipt uploaded" : "New order",
            message: receipt
              ? `Receipt for order #${order.orderCode.slice(-6).toUpperCase()} (${total.toFixed(2)} Br) needs verification`
              : `Order #${order.orderCode.slice(-6).toUpperCase()} from ${order.table?.name ?? "a table"}`,
            type: receipt ? "payment_submitted" : "new_order",
            fromTableId: table.id,
            toUserId,
            createdAt: day,
          })),
        });
      }
    }
  }
  console.log(`✔ ${orders} demo orders over the last 7 days (${pendingReceipts} receipt${pendingReceipts === 1 ? "" : "s"} waiting for verification)`);
}

async function main() {
  console.log("Seeding demo data…\n");
  await seedRbac();
  const org = await seedOrganization();
  await seedStaff();
  await seedTables();
  await seedMenu();
  await seedPromotions();
  await seedBankAccounts(org.name);
  await seedFeedback();
  await seedOrderHistory();

  console.log(`\nImages: ${stats.photo} photos downloaded, ${stats.generated} generated, ${stats.cache} reused`);
  console.log("\nSign in (or use the demo buttons on the sign-in page):");
  for (const a of DEMO_ACCOUNTS) {
    console.log(`  ${a.key.padEnd(8)} ${a.phone}  /  ${a.key === "admin" ? ADMIN_PASSWORD : a.key === "waiter" ? "(existing password, or " + DEMO_PASSWORD + ")" : DEMO_PASSWORD}`);
  }
  console.log(`\nGuest menu: /en/${org.clientPassCode}/<tableId>/home  (scan any table QR code)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
