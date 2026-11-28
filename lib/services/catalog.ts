import "server-only";
import type { Prisma } from "@/lib/generated/prisma/client";
import prisma from "@/lib/db";
import { notFound } from "@/lib/api/http";
import { removeImage, saveImage } from "@/lib/api/upload";
import type {
  CategoryInput,
  ListQuery,
  ProductInput,
  PromotionInput,
} from "@/lib/zodSchema";
import { paginate, skipTake } from "./pagination";

// =====================================================================
// Categories
// =====================================================================

export async function listCategories({ page, pageSize, search }: ListQuery) {
  const where: Prisma.productCategoryWhereInput = search
    ? { cname: { contains: search } }
    : {};
  const [items, total] = await prisma.$transaction([
    prisma.productCategory.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { product: true } } },
      ...skipTake(page, pageSize),
    }),
    prisma.productCategory.count({ where }),
  ]);
  return paginate(items, total, page, pageSize);
}

export function categoryOptions() {
  return prisma.productCategory.findMany({
    select: { id: true, cname: true },
    orderBy: { cname: "asc" },
  });
}

export async function createCategory(input: CategoryInput, photo?: File) {
  const photoName = photo ? await saveImage(photo) : undefined;
  return prisma.productCategory.create({
    data: { cname: input.cname, photo: photoName },
  });
}

export async function updateCategory(id: string, input: CategoryInput, photo?: File) {
  const existing = await prisma.productCategory.findUnique({ where: { id } });
  if (!existing) throw notFound("Category not found");

  const photoName = photo ? await saveImage(photo) : undefined;
  const updated = await prisma.productCategory.update({
    where: { id },
    data: { cname: input.cname, ...(photoName && { photo: photoName }) },
  });
  if (photoName) await removeImage(existing.photo);
  return updated;
}

export async function deleteCategory(id: string) {
  const deleted = await prisma.productCategory.delete({ where: { id } });
  await removeImage(deleted.photo);
  return deleted;
}

// =====================================================================
// Products
// =====================================================================

export async function listProducts({ page, pageSize, search }: ListQuery) {
  const where: Prisma.productWhereInput = search
    ? {
        OR: [
          { name: { contains: search } },
          { description: { contains: search } },
        ],
      }
    : {};
  const [items, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      include: { category: { select: { id: true, cname: true } } },
      orderBy: { createdAt: "desc" },
      ...skipTake(page, pageSize),
    }),
    prisma.product.count({ where }),
  ]);
  return paginate(items, total, page, pageSize);
}

export async function getProduct(id: string) {
  const product = await prisma.product.findUnique({
    where: { id },
    include: { category: { select: { id: true, cname: true } } },
  });
  if (!product) throw notFound("Product not found");
  return product;
}

export async function createProduct(input: ProductInput, photo?: File) {
  const photoName = photo ? await saveImage(photo) : "";
  return prisma.product.create({ data: { ...input, photo: photoName } });
}

export async function updateProduct(id: string, input: ProductInput, photo?: File) {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) throw notFound("Product not found");

  const photoName = photo ? await saveImage(photo) : undefined;
  const updated = await prisma.product.update({
    where: { id },
    data: { ...input, ...(photoName && { photo: photoName }) },
  });
  if (photoName) await removeImage(existing.photo);
  return updated;
}

export async function deleteProduct(id: string) {
  const deleted = await prisma.product.delete({ where: { id } });
  await removeImage(deleted.photo);
  return deleted;
}

// =====================================================================
// Promotions
// =====================================================================

export async function listPromotions({ page, pageSize, search }: ListQuery) {
  const where: Prisma.promotionWhereInput = search
    ? {
        OR: [
          { title: { contains: search } },
          { description: { contains: search } },
        ],
      }
    : {};
  const [items, total] = await prisma.$transaction([
    prisma.promotion.findMany({
      where,
      orderBy: { createdAt: "desc" },
      ...skipTake(page, pageSize),
    }),
    prisma.promotion.count({ where }),
  ]);
  return paginate(items, total, page, pageSize);
}

type PromotionData = Omit<PromotionInput, "notify">;

export async function createPromotion(input: PromotionData, photo: File) {
  const photoName = await saveImage(photo);
  return prisma.promotion.create({
    data: { title: input.title, description: input.description, photo: photoName },
  });
}

export async function updatePromotion(id: string, input: PromotionData, photo?: File) {
  const existing = await prisma.promotion.findUnique({ where: { id } });
  if (!existing) throw notFound("Promotion not found");

  const photoName = photo ? await saveImage(photo) : undefined;
  const updated = await prisma.promotion.update({
    where: { id },
    data: {
      title: input.title,
      description: input.description ?? null,
      ...(photoName && { photo: photoName }),
    },
  });
  if (photoName) await removeImage(existing.photo);
  return updated;
}

export async function deletePromotion(id: string) {
  const deleted = await prisma.promotion.delete({ where: { id } });
  await removeImage(deleted.photo);
  return deleted;
}

// =====================================================================
// Public menu
// =====================================================================

/** Everything the customer menu needs in a single round trip. */
export async function getMenu() {
  const [promotions, categories, products] = await prisma.$transaction([
    prisma.promotion.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.productCategory.findMany({
      orderBy: { cname: "asc" },
      select: { id: true, cname: true, photo: true },
    }),
    prisma.product.findMany({
      where: { isAvailable: true },
      orderBy: [{ isFeatured: "desc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        description: true,
        photo: true,
        price: true,
        discount: true,
        isFeatured: true,
        categoryId: true,
      },
    }),
  ]);
  return { promotions, categories, products };
}
