//tests/integration/catalog-flow.test.ts
import { describe, it, expect, beforeEach, afterAll, vi } from "vitest";
import { prisma } from "../../src/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  signSessionUserId,
  hashPassword,
} from "../../src/lib/auth";
import {
  GET as getDepartments,
  POST as createDepartment,
} from "../../src/app/api/departments/route";
import {
  PUT as updateDepartment,
  DELETE as deleteDepartment,
} from "../../src/app/api/departments/[id]/route";
import {
  GET as getIngredients,
  POST as createIngredient,
} from "../../src/app/api/ingredients/route";
import {
  PUT as updateIngredient,
  DELETE as deleteIngredient,
} from "../../src/app/api/ingredients/[id]/route";
import { GET as getAffectedProducts } from "../../src/app/api/ingredients/[id]/affected-products/route";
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
  GET as getCategoryIngredients,
  PUT as putCategoryIngredients,
} from "../../src/app/api/category-ingredients/route";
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

const TEST_USER_PREFIX = "int-cat-user-";

async function setSessionCookie(userId: string | null) {
  if (!userId) {
    cookieJar.delete(SESSION_COOKIE_NAME);
    return;
  }
  cookieJar.set(SESSION_COOKIE_NAME, signSessionUserId(userId));
}

function makeJsonRequest(
  url: string,
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  body?: unknown
) {
  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

function makeFormRequest(
  url: string,
  method: "POST" | "PATCH",
  fields: Record<string, string | string[]>
) {
  const formData = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (Array.isArray(value)) {
      for (const v of value) {
        formData.append(key, v);
      }
    } else {
      formData.append(key, value);
    }
  }
  return new Request(url, {
    method,
    body: formData,
  });
}

describe("Integration Flow: Reparti -> Ingredienti -> Categorie -> Prodotti", () => {
  const createdUserIds: string[] = [];
  const createdDepartmentIds: number[] = [];
  const createdIngredientIds: number[] = [];
  const createdCategoryIds: number[] = [];
  const createdProductIds: number[] = [];

  async function createTestUser(role: "admin" | "gestore" | "cliente") {
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const id = `${TEST_USER_PREFIX}${unique}`;
    const user = await prisma.user.create({
      data: {
        id,
        name: `Catalog ${role}`,
        email: `${id}@test.local`,
        passwordHash: hashPassword("CatalogTestPass123!"),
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

    if (createdCategoryIds.length > 0) {
      await prisma.categoryIngredient.deleteMany({
        where: { categoryId: { in: createdCategoryIds } },
      });
      await prisma.category.deleteMany({
        where: { id: { in: createdCategoryIds } },
      });
    }

    if (createdIngredientIds.length > 0) {
      await prisma.productIngredient.deleteMany({
        where: { ingredientId: { in: createdIngredientIds } },
      });
      await prisma.categoryIngredient.deleteMany({
        where: { ingredientId: { in: createdIngredientIds } },
      });
      await prisma.ingredient.deleteMany({
        where: { id: { in: createdIngredientIds } },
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

  it("1. Reparti di Produzione: verifica limite di 2 reparti produttivi, crea, aggiorna, legge ed elimina", async () => {
    const admin = await createTestUser("admin");
    await setSessionCookie(admin.id);

    const stamp = Date.now();
    const existingProdDepts = await prisma.productionDepartment.count({
      where: { fixedTimeMinutes: null },
    });

    if (existingProdDepts >= 2) {
      // Se ci sono già 2 reparti produttivi sul DB, un ulteriore reparto con fixedTimeMinutes: null deve restituire 400
      const overLimitRes = await createDepartment(
        makeJsonRequest("http://localhost:3000/api/departments", "POST", {
          name: `Reparto Limite ${stamp}`,
          maxCapacity: 5,
          cycleTimeMinutes: 4,
          fixedTimeMinutes: null,
        })
      );
      expect(overLimitRes.status).toBe(400);
    }

    // Crea un reparto con fixedTimeMinutes impostato per testare CRUD completo (201 -> PUT -> GET -> DELETE)
    const dept1Res = await createDepartment(
      makeJsonRequest("http://localhost:3000/api/departments", "POST", {
        name: `Forno Pizze ${stamp}`,
        maxCapacity: 12,
        cycleTimeMinutes: 8,
        fixedTimeMinutes: 15,
      })
    );
    expect(dept1Res.status).toBe(201);
    const dept1Json = await dept1Res.json();
    const dept1Id = Number(dept1Json.data.id);
    createdDepartmentIds.push(dept1Id);

    // Aggiornamento reparto
    const updRes = await updateDepartment(
      makeJsonRequest(
        `http://localhost:3000/api/departments/${dept1Id}`,
        "PUT",
        {
          name: `Forno Legna ${stamp}`,
          maxCapacity: 15,
        }
      ),
      { params: Promise.resolve({ id: String(dept1Id) }) }
    );
    expect(updRes.status).toBe(200);
    const updJson = await updRes.json();
    expect(updJson.data.name).toBe(`Forno Legna ${stamp}`);
    expect(updJson.data.maxCapacity).toBe(15);

    // Verifica GET lista
    const listRes = await getDepartments();
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(
      listJson.data.some((d: { id: number }) => d.id === dept1Id)
    ).toBe(true);

    // Eliminazione reparto
    const delRes = await deleteDepartment(
      makeJsonRequest(`http://localhost:3000/api/departments/${dept1Id}`, "DELETE"),
      { params: Promise.resolve({ id: String(dept1Id) }) }
    );
    expect(delRes.status).toBe(200);
    createdDepartmentIds.splice(createdDepartmentIds.indexOf(dept1Id), 1);
  });

  it("2. Ingredienti: crea, aggiorna stock/prezzo al kg, verifica prodotti collegati ed elimina", async () => {
    const admin = await createTestUser("admin");
    await setSessionCookie(admin.id);

    const stamp = Date.now();
    const ingRes = await createIngredient(
      makeJsonRequest("http://localhost:3000/api/ingredients", "POST", {
        name: `Mozzarella Fior di Latte ${stamp}`,
        price: 1.5,
        pricePerKg: 12,
        isSpecial: false,
      })
    );
    expect(ingRes.status).toBe(201);
    const ingJson = await ingRes.json();
    const ingredientId = Number(ingJson.data.id);
    createdIngredientIds.push(ingredientId);

    const updRes = await updateIngredient(
      makeJsonRequest(
        `http://localhost:3000/api/ingredients/${ingredientId}`,
        "PUT",
        {
          inStock: false,
          pricePerKg: 14.5,
        }
      ),
      { params: Promise.resolve({ id: String(ingredientId) }) }
    );
    expect(updRes.status).toBe(200);
    const updJson = await updRes.json();
    expect(updJson.ingredient.inStock).toBe(false);
    expect(Number(updJson.ingredient.pricePerKg)).toBe(14.5);

    const listRes = await getIngredients();
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(
      listJson.data.some((i: { id: number }) => i.id === ingredientId)
    ).toBe(true);

    const affectedRes = await getAffectedProducts(
      new Request(
        `http://localhost:3000/api/ingredients/${ingredientId}/affected-products`
      ),
      { params: Promise.resolve({ id: String(ingredientId) }) }
    );
    expect(affectedRes.status).toBe(200);
    const affectedJson = await affectedRes.json();
    expect(Array.isArray(affectedJson.products)).toBe(true);

    const delRes = await deleteIngredient(
      makeJsonRequest(
        `http://localhost:3000/api/ingredients/${ingredientId}`,
        "DELETE"
      ),
      { params: Promise.resolve({ id: String(ingredientId) }) }
    );
    expect(delRes.status).toBe(200);
    createdIngredientIds.splice(createdIngredientIds.indexOf(ingredientId), 1);
  });

  it("3. Categorie e Grammature: crea, aggiorna, riordina, salva grammature categoria-ingrediente ed elimina", async () => {
    const admin = await createTestUser("admin");
    await setSessionCookie(admin.id);

    const stamp = Date.now();
    const dept = await prisma.productionDepartment.create({
      data: {
        name: `Reparto Cat ${stamp}`,
        maxCapacity: 10,
        cycleTimeMinutes: 7,
        fixedTimeMinutes: 10,
      },
    });
    createdDepartmentIds.push(dept.id);

    const ing = await prisma.ingredient.create({
      data: {
        name: `Pomodoro San Marzano ${stamp}`,
        price: 1.0,
        pricePerKg: 8.0,
        inStock: true,
        isSpecial: false,
      },
    });
    createdIngredientIds.push(ing.id);

    const cat1Res = await createCategory(
      makeJsonRequest("http://localhost:3000/api/categories", "POST", {
        name: `Pizze Classiche ${stamp}`,
        hasIngredients: true,
        departmentId: dept.id,
      })
    );
    expect(cat1Res.status).toBe(201);
    const cat1Id = Number((await cat1Res.json()).data.id);
    createdCategoryIds.push(cat1Id);

    const cat2Res = await createCategory(
      makeJsonRequest("http://localhost:3000/api/categories", "POST", {
        name: `Pizze Speciali ${stamp}`,
        hasIngredients: true,
        departmentId: dept.id,
      })
    );
    expect(cat2Res.status).toBe(201);
    const cat2Id = Number((await cat2Res.json()).data.id);
    createdCategoryIds.push(cat2Id);

    // Aggiornamento categoria
    const updCatRes = await updateCategory(
      makeJsonRequest(
        `http://localhost:3000/api/categories/${cat1Id}`,
        "PUT",
        {
          name: `Pizze Tradizionali ${stamp}`,
          hasIngredients: true,
        }
      ),
      { params: Promise.resolve({ id: String(cat1Id) }) }
    );
    expect(updCatRes.status).toBe(200);

    // Riordinamento categorie
    const reorderRes = await reorderCategories(
      makeJsonRequest("http://localhost:3000/api/categories/reorder", "PUT", {
        items: [
          { id: cat1Id, position: 10 },
          { id: cat2Id, position: 5 },
        ],
      })
    );
    expect(reorderRes.status).toBe(200);

    const catsListRes = await getCategories();
    expect(catsListRes.status).toBe(200);
    const catsListJson = await catsListRes.json();
    const fetchedCat1 = catsListJson.data.find(
      (c: { id: number }) => c.id === cat1Id
    );
    expect(fetchedCat1?.position).toBe(10);

    // Grammature categoria-ingrediente
    const putGramRes = await putCategoryIngredients(
      makeJsonRequest("http://localhost:3000/api/category-ingredients", "PUT", {
        items: [
          {
            categoryId: cat1Id,
            ingredientId: ing.id,
            quantity: 120,
          },
        ],
      })
    );
    expect(putGramRes.status).toBe(200);

    const getGramRes = await getCategoryIngredients();
    expect(getGramRes.status).toBe(200);
    const getGramJson = await getGramRes.json();
    const savedGram = getGramJson.categoryIngredients.find(
      (g: { categoryId: number; ingredientId: number }) =>
        g.categoryId === cat1Id && g.ingredientId === ing.id
    );
    expect(savedGram).toBeDefined();
    expect(Number(savedGram.quantity)).toBe(120);

    // Eliminazione categoria 2
    const delCatRes = await deleteCategory(
      makeJsonRequest(`http://localhost:3000/api/categories/${cat2Id}`, "DELETE"),
      { params: Promise.resolve({ id: String(cat2Id) }) }
    );
    expect(delCatRes.status).toBe(200);
    createdCategoryIds.splice(createdCategoryIds.indexOf(cat2Id), 1);
  });

  it("4. Prodotti: crea con ingredienti/categoria, aggiorna via PATCH FormData, riordina ed elimina", async () => {
    const admin = await createTestUser("admin");
    await setSessionCookie(admin.id);

    const stamp = Date.now();
    const cat = await prisma.category.create({
      data: {
        name: `Categoria Prodotti ${stamp}`,
        slug: `cat-prodotti-${stamp}`,
        hasIngredients: true,
      },
    });
    createdCategoryIds.push(cat.id);

    const ing1 = await prisma.ingredient.create({
      data: {
        name: `Impasto Classico ${stamp}`,
        price: 0,
        pricePerKg: 5,
        inStock: true,
        isSpecial: false,
      },
    });
    const ing2 = await prisma.ingredient.create({
      data: {
        name: `Basilico Fresco ${stamp}`,
        price: 0.5,
        pricePerKg: 20,
        inStock: true,
        isSpecial: false,
      },
    });
    createdIngredientIds.push(ing1.id, ing2.id);

    // Creazione prodotto via FormData
    const createRes = await createProduct(
      makeFormRequest("http://localhost:3000/api/products", "POST", {
        name: `Margherita DOC ${stamp}`,
        description: "Pomodoro, fior di latte e basilico",
        price: "9.50",
        categorySlug: cat.slug,
        ingredientIds: [String(ing1.id), String(ing2.id)],
      })
    );
    expect(createRes.status).toBe(201);
    const createJson = await createRes.json();
    const prod1Id = Number(createJson.data.id);
    createdProductIds.push(prod1Id);
    expect(Number(createJson.data.price)).toBe(9.5);
    expect(createJson.data.ingredients).toHaveLength(2);

    // Crea un secondo prodotto per testare il riordino
    const prod2 = await prisma.product.create({
      data: {
        name: `Marinara ${stamp}`,
        description: "Aglio e origano",
        price: 7.5,
        categoryId: cat.id,
        position: 1,
      },
    });
    createdProductIds.push(prod2.id);

    // Modifica prodotto via PATCH FormData
    const patchRes = await patchProduct(
      makeFormRequest(
        `http://localhost:3000/api/product/${prod1Id}`,
        "PATCH",
        {
          name: `Margherita Verace ${stamp}`,
          price: "10.00",
        }
      ),
      { params: Promise.resolve({ id: String(prod1Id) }) }
    );
    expect(patchRes.status).toBe(200);
    const patchJson = await patchRes.json();
    expect(patchJson.data.name).toBe(`Margherita Verace ${stamp}`);
    expect(Number(patchJson.data.price)).toBe(10);

    // Riordinamento prodotti
    const reorderRes = await reorderProducts(
      makeJsonRequest("http://localhost:3000/api/products/reorder", "PUT", {
        items: [
          { id: prod1Id, position: 2 },
          { id: prod2.id, position: 1 },
        ],
      })
    );
    expect(reorderRes.status).toBe(200);

    const listRes = await getProducts();
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    const fetchedProd1 = listJson.data.find(
      (p: { id: number }) => p.id === prod1Id
    );
    expect(fetchedProd1?.position).toBe(2);

    // Eliminazione prodotto 1
    const delRes = await deleteProduct(
      makeJsonRequest(
        `http://localhost:3000/api/product/${prod1Id}`,
        "DELETE"
      ),
      { params: Promise.resolve({ id: String(prod1Id) }) }
    );
    expect(delRes.status).toBe(200);
    createdProductIds.splice(createdProductIds.indexOf(prod1Id), 1);
  });
});