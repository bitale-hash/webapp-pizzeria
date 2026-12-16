//tests/integration/catalog-reorder-flow.test.ts

import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import { prisma } from "../../src/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  signSessionUserId,
  hashPassword,
} from "../../src/lib/auth";
import {
  GET as getCategories,
  POST as createCategory,
} from "../../src/app/api/categories/route";
import {
  PUT as updateCategory,
  DELETE as deleteCategory,
} from "../../src/app/api/categories/[id]/route";
import { PUT as reorderCategories } from "../../src/app/api/categories/reorder/route";
import {
  GET as getProducts,
  POST as createProduct,
} from "../../src/app/api/products/route";
import {
  PATCH as patchProduct,
  DELETE as deleteProduct,
} from "../../src/app/api/products/[id]/route";
import { PUT as reorderProducts } from "../../src/app/api/products/reorder/route";

const cookieJar = vi.hoisted(() => new Map<string, string>());

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => {
      const value = cookieJar.get(name);
      return value !== undefined ? { name, value } : undefined;
    },
    set: (name: string, value: string) => {
      cookieJar.set(name, value);
    },
    delete: (name: string) => {
      cookieJar.delete(name);
    },
  })),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

const TEST_PREFIX = "int-catprod-";

async function setSessionCookie(userId: string | null) {
  if (!userId) {
    cookieJar.delete(SESSION_COOKIE_NAME);
    return;
  }
  cookieJar.set(SESSION_COOKIE_NAME, signSessionUserId(userId));
}

function makeProductFormData(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    fd.set(k, v);
  }
  return fd;
}

describe("Integration Flow: Categorie, Prodotti e Riordino Catalogo", () => {
  const createdUserIds: string[] = [];
  const createdDepartmentIds: number[] = [];
  const createdCategoryIds: number[] = [];
  const createdIngredientIds: number[] = [];
  const createdProductIds: number[] = [];

  async function createTestUser(role: "admin" | "cliente") {
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const id = `${TEST_PREFIX}user-${unique}`;
    const user = await prisma.user.create({
      data: {
        id,
        name: `CatProd ${role}`,
        email: `${id}@test.local`,
        passwordHash: hashPassword("CatProdPass123!"),
        role,
        points: 0,
      },
    });
    createdUserIds.push(user.id);
    return user;
  }

  beforeEach(async () => {
    vi.clearAllMocks();
    await setSessionCookie(null);
  });

  afterAll(async () => {
    await setSessionCookie(null);

    if (createdProductIds.length > 0) {
      await prisma.productIngredient.deleteMany({
        where: { productId: { in: createdProductIds } },
      });
      await prisma.product.deleteMany({
        where: { id: { in: createdProductIds } },
      });
    }

    if (createdIngredientIds.length > 0) {
      await prisma.ingredient.deleteMany({
        where: { id: { in: createdIngredientIds } },
      });
    }

    if (createdCategoryIds.length > 0) {
      await prisma.category.deleteMany({
        where: { id: { in: createdCategoryIds } },
      });
    }

    if (createdDepartmentIds.length > 0) {
      await prisma.productionDepartment.deleteMany({
        where: { id: { in: createdDepartmentIds } },
      });
    }

    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }

    await prisma.$disconnect();
  });

  it("1. Controllo permessi (401/403) su mutazioni categorie, prodotti e reorder", async () => {
    // Non autenticato -> 401
    expect(
      (
        await createCategory(
          new Request("http://localhost:3000/api/categories", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: "Categoria Unauth" }),
          })
        )
      ).status
    ).toBe(401);

    expect(
      (
        await createProduct(
          new Request("http://localhost:3000/api/products", {
            method: "POST",
            body: makeProductFormData({
              name: "Pizza Unauth",
              price: "8",
              categorySlug: "pizze",
            }),
          })
        )
      ).status
    ).toBe(401);

    // Non admin -> 403
    const client = await createTestUser("cliente");
    await setSessionCookie(client.id);

    expect(
      (
        await createCategory(
          new Request("http://localhost:3000/api/categories", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name: "Categoria Cliente" }),
          })
        )
      ).status
    ).toBe(403);

    expect(
      (
        await reorderCategories(
          new Request("http://localhost:3000/api/categories/reorder", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ items: [{ id: 1, position: 0 }] }),
          })
        )
      ).status
    ).toBe(403);

    expect(
      (
        await reorderProducts(
          new Request("http://localhost:3000/api/products/reorder", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ items: [{ id: 1, position: 0 }] }),
          })
        )
      ).status
    ).toBe(403);
  });

  it("2. CRUD Categorie, duplicato slug (409) e riordino PUT /api/categories/reorder", async () => {
    const admin = await createTestUser("admin");
    await setSessionCookie(admin.id);

    const stamp = `${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`;
    const dept = await prisma.productionDepartment.create({
      data: {
        name: `${TEST_PREFIX}Dept ${stamp}`,
        maxCapacity: 15,
      },
    });
    createdDepartmentIds.push(dept.id);

    const catAName = `${TEST_PREFIX}Pizze ${stamp}`;
    const catBName = `${TEST_PREFIX}Fritti ${stamp}`;

    const resA = await createCategory(
      new Request("http://localhost:3000/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: catAName,
          hasIngredients: true,
          departmentId: dept.id,
        }),
      })
    );
    expect(resA.status).toBe(201);
    const catA = (await resA.json()).data;
    createdCategoryIds.push(catA.id);

    const resB = await createCategory(
      new Request("http://localhost:3000/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: catBName,
          hasIngredients: false,
          departmentId: dept.id,
        }),
      })
    );
    expect(resB.status).toBe(201);
    const catB = (await resB.json()).data;
    createdCategoryIds.push(catB.id);

    // Duplicato nome/slug -> 409
    const dupRes = await createCategory(
      new Request("http://localhost:3000/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: catAName }),
      })
    );
    expect(dupRes.status).toBe(409);

    // Aggiornamento categoria -> 200
    const updRes = await updateCategory(
      new Request(`http://localhost:3000/api/categories/${catB.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hasIngredients: true }),
      }),
      { params: Promise.resolve({ id: String(catB.id) }) }
    );
    expect(updRes.status).toBe(200);
    expect((await updRes.json()).data.hasIngredients).toBe(true);

    // Riordino categorie -> 200
    const reorderRes = await reorderCategories(
      new Request("http://localhost:3000/api/categories/reorder", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [
            { id: catB.id, position: 1 },
            { id: catA.id, position: 2 },
          ],
        }),
      })
    );
    expect(reorderRes.status).toBe(200);

    const listRes = await getCategories();
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    const dbCatA = listJson.data.find((c: { id: number }) => c.id === catA.id);
    const dbCatB = listJson.data.find((c: { id: number }) => c.id === catB.id);
    expect(dbCatB?.position).toBe(1);
    expect(dbCatA?.position).toBe(2);

    // Eliminazione categoria -> 200
    const delB = await deleteCategory(
      new Request(`http://localhost:3000/api/categories/${catB.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: String(catB.id) }) }
    );
    expect(delB.status).toBe(200);
    const idxB = createdCategoryIds.indexOf(catB.id);
    if (idxB !== -1) createdCategoryIds.splice(idxB, 1);
  });

  it("3. CRUD Prodotti con ingredienti e riordino PUT /api/products/reorder", async () => {
    const admin = await createTestUser("admin");
    await setSessionCookie(admin.id);

    const stamp = `${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`;
    const category = await prisma.category.create({
      data: {
        name: `${TEST_PREFIX}ProdCat ${stamp}`,
        slug: `${TEST_PREFIX}prodcat-${stamp}`,
        hasIngredients: true,
      },
    });
    createdCategoryIds.push(category.id);

    const ing = await prisma.ingredient.create({
      data: {
        name: `${TEST_PREFIX}FiorDiLatte ${stamp}`,
        price: 1.5,
        pricePerKg: 12,
        inStock: true,
      },
    });
    createdIngredientIds.push(ing.id);

    // Creazione primo prodotto con ingrediente -> 201
    const createP1 = await createProduct(
      new Request("http://localhost:3000/api/products", {
        method: "POST",
        body: makeProductFormData({
          name: `${TEST_PREFIX}Margherita ${stamp}`,
          description: "Classica",
          price: "8.5",
          categorySlug: category.slug,
          ingredientIds: JSON.stringify([ing.id]),
        }),
      })
    );
    expect(createP1.status).toBe(201);
    const p1 = (await createP1.json()).data;
    createdProductIds.push(p1.id);
    expect(p1.ingredients?.length).toBe(1);

    // Creazione secondo prodotto -> 201
    const createP2 = await createProduct(
      new Request("http://localhost:3000/api/products", {
        method: "POST",
        body: makeProductFormData({
          name: `${TEST_PREFIX}Capricciosa ${stamp}`,
          price: "11",
          categorySlug: category.slug,
        }),
      })
    );
    expect(createP2.status).toBe(201);
    const p2 = (await createP2.json()).data;
    createdProductIds.push(p2.id);

    // PATCH prodotto -> 200
    const patchRes = await patchProduct(
      new Request(`http://localhost:3000/api/product/${p1.id}`, {
        method: "PATCH",
        body: makeProductFormData({
          price: "9.0",
          description: "Aggiornata",
        }),
      }),
      { params: Promise.resolve({ id: String(p1.id) }) }
    );
    expect(patchRes.status).toBe(200);
    expect(Number((await patchRes.json()).data.price)).toBe(9);

    // Reorder prodotti -> 200
    const reorderRes = await reorderProducts(
      new Request("http://localhost:3000/api/products/reorder", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: [
            { id: p2.id, position: 1 },
            { id: p1.id, position: 2 },
          ],
        }),
      })
    );
    expect(reorderRes.status).toBe(200);

    const allProductsRes = await getProducts();
    expect(allProductsRes.status).toBe(200);
    const allProductsJson = await allProductsRes.json();
    const dbP1 = allProductsJson.data.find((p: { id: number }) => p.id === p1.id);
    const dbP2 = allProductsJson.data.find((p: { id: number }) => p.id === p2.id);
    expect(dbP2?.position).toBe(1);
    expect(dbP1?.position).toBe(2);

    // DELETE prodotto -> 200
    const delRes = await deleteProduct(
      new Request(`http://localhost:3000/api/product/${p2.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: String(p2.id) }) }
    );
    expect(delRes.status).toBe(200);
    const idxP2 = createdProductIds.indexOf(p2.id);
    if (idxP2 !== -1) createdProductIds.splice(idxP2, 1);
  });
});