import { expect, test } from "@playwright/test";

test.describe("Lifecycle Guardrail, Budget Envelope, Stage Config & Traceability Matrix (TST-E2E-005)", () => {
  test("verifies lifecycle transition guardrail, budget update, stage WIP config, and /traceability route", async ({
    page,
  }) => {
    await page.goto("/en-US/mission-control");

    const lifecycleSection = page.locator(
      'section[aria-labelledby="lifecycle-budget-heading"]',
    );

    // 1. Lifecycle guardrail blocks In Orbit while mandatory gates are Hold
    await lifecycleSection
      .getByRole("button", { name: "In Orbit", exact: true })
      .click();
    await expect(lifecycleSection.getByRole("alert")).toContainText(
      /mandatory Launch Gates remain Hold or Scrub/i,
    );

    // 2. Edit budget envelope inline and verify updated burn percentage + diagnostic
    await lifecycleSection
      .getByRole("button", { name: "Edit Budget Envelope" })
      .click();
    await lifecycleSection.getByLabel("Planned Budget").fill("100000");
    await lifecycleSection.getByLabel("Spent Budget").fill("105000");
    await lifecycleSection
      .getByRole("button", { name: "Save Envelope" })
      .click();
    await expect(lifecycleSection.getByText("105%")).toBeVisible();

    const diagnosticsSection = page.locator(
      'section[aria-labelledby="diagnostics-heading"]',
    );
    await expect(
      diagnosticsSection.getByText(/Mission Budget Burn Warning \/ Overrun/i),
    ).toBeVisible();

    // 3. Configure Ignition & Build stage WIP limit inline
    const ignitionLane = page.locator('section[aria-label="Ignition & Build"]');
    await ignitionLane.getByRole("button", { name: "Configure" }).click();
    await ignitionLane.getByLabel("WIP Limit (1-20)").fill("6");
    await ignitionLane.getByRole("button", { name: "Save Stage" }).click();
    await expect(ignitionLane.getByText(/WIP: \d+\/6/)).toBeVisible();

    // 4. Navigate to /en-US/traceability and verify prefix filter + search
    await page.getByRole("link", { name: "Traceability" }).click();
    await expect(page).toHaveURL(/\/en-US\/traceability$/);
    await expect(
      page.getByRole("heading", { name: "Spaceport Traceability Matrix" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "ADR", exact: true }).click();
    await expect(page.getByRole("cell", { name: /ADR-/ }).first()).toBeVisible();

    await page
      .getByPlaceholder(/Search REQ-\*, ADR-\*/i)
      .fill("ADR-0001");
    await expect(page.getByRole("cell", { name: "ADR-0001" })).toBeVisible();

    // 5. Verify pt-BR localization on /pt-BR/traceability
    await page.goto("/pt-BR/traceability");
    await expect(
      page.getByRole("heading", {
        name: "Matriz de Rastreabilidade do Spaceport",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Exportar CSV" }),
    ).toBeVisible();
  });
});
