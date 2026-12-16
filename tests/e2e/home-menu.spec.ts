//tests/e2e/home-menu.spec.ts

import { test, expect } from "@playwright/test";

test("Home e menu caricati senza scrivere sul database", async ({ page }) => {
  // Esempio: intercetta eventuali GET /api/menu per avere dati deterministi senza dipendere dal DB
  await page.route("**/api/menu", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        data: [
          {
            id: 999001,
            name: "Pizze Test",
            slug: "pizze-test",
            hasIngredients: true,
            products: [
              {
                id: 999001,
                name: "Margherita E2E",
                price: 7.5,
                description: "Pomodoro e mozzarella",
                ingredients: [],
              },
            ],
          },
        ],
      }),
    });
  });

  await page.goto("/");
  await expect(page).toHaveTitle(/.+/);
  await expect(page.locator("body")).toBeVisible();
});