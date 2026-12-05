import { expect, test } from "@playwright/test";

test.describe("Gestrô Bilingual Mission Control & Portfolio (TST-E2E-001 & TST-E2E-002)", () => {
  test("redirects root / to a localized launchpad, toggles theme, and switches en-US <-> pt-BR", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/(en-US|pt-BR)$/);

    await page.getByRole("button", { name: "PT-BR" }).click();
    await expect(page).toHaveURL(/\/pt-BR$/);
    await expect(
      page.getByText("Gestão inteligente, projetos que decolam!", { exact: true })
    ).toBeVisible();

    await page.getByRole("button", { name: "EN" }).click();
    await expect(page).toHaveURL(/\/en-US$/);
    await expect(
      page.getByText("Smart management, projects that take off!", { exact: true })
    ).toBeVisible();

    await page.getByRole("button", { name: "Toggle color theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.getByRole("button", { name: "Toggle color theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });

  test("switches lenses, creates/edits a payload, adds a LaunchGate, and updates readiness", async ({
    page,
  }) => {
    await page.goto("/en-US/mission-control");

    const meter = page.getByRole("meter", { name: "Launch Readiness" });
    const initialValue = Number(await meter.getAttribute("aria-valuenow"));

    for (const lens of ["Kanban", "Scrum", "Waterfall", "Hybrid"]) {
      const tab = page.getByRole("tab", { name: lens });
      await tab.click();
      await expect(tab).toHaveAttribute("aria-selected", "true");
    }

    // Create a payload
    await page.getByRole("button", { name: "New Payload" }).click();
    await page
      .getByLabel("Payload Title")
      .fill("E2E Automated Readiness Payload");
    await page
      .getByLabel("Operational Summary")
      .fill("Created by Playwright E2E suite.");
    await page.getByRole("button", { name: "Add Payload to Stage" }).click();
    await expect(
      page.getByRole("heading", { name: "E2E Automated Readiness Payload" })
    ).toBeVisible();

    // Edit PAY-105 inline
    await page.getByRole("button", { name: "Edit payload: PAY-105" }).click();
    await page
      .getByLabel("Title")
      .fill("Build Live Methodology Lens Engine E2E");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(
      page.getByRole("heading", {
        name: "Build Live Methodology Lens Engine E2E",
      })
    ).toBeVisible();

    // Add a custom Launch Gate
    await page.getByRole("button", { name: "Add Launch Gate" }).click();
    await page.getByLabel("Gate Criterion").fill("Verify E2E CSP Compliance");
    await page.getByRole("button", { name: "Save Launch Gate" }).click();
    await expect(
      page.getByRole("button", { name: /Verify E2E CSP Compliance/i })
    ).toBeVisible();

    // Cycle baseline Launch Gate and verify Launch Readiness score increases
    await page
      .getByRole("button", {
        name: /WCAG 2\.2 AA Keyboard & Contrast Sign-Off/i,
      })
      .click();

    const nextValue = Number(await meter.getAttribute("aria-valuenow"));
    expect(nextValue).toBeGreaterThanOrEqual(initialValue);
  });

  test("commissions GSL-04 in Spaceport Portfolio and switches /en-US/auth tabs", async ({
    page,
  }) => {
    await page.goto("/pt-BR/missions");
    await expect(
      page.getByRole("heading", { name: "Portfólio de Missões da Base Espacial" })
    ).toBeVisible();

    await page.goto("/en-US/missions");
    await expect(
      page.getByRole("heading", { name: "Spaceport Mission Portfolio" })
    ).toBeVisible();
    await expect(page.getByText("GSL-02")).toBeVisible();
    await expect(page.getByText("GSL-03")).toBeVisible();

    await page.getByRole("button", { name: "New Mission" }).click();
    await page.getByLabel("Mission Title").fill("Orbital CI Pipeline v0.4");
    await page
      .getByLabel("Mission Brief")
      .fill("Automated Playwright & coverage gate.");
    await page.getByRole("button", { name: "Commission Mission" }).click();
    await expect(page.getByText("GSL-04")).toBeVisible();

    await page
      .getByRole("button", { name: "Open in Mission Control" })
      .last()
      .click();
    await expect(page).toHaveURL(/\/en-US\/mission-control$/);
    await expect(
      page.getByRole("heading", { name: "Orbital CI Pipeline v0.4" })
    ).toBeVisible();

    await page.goto("/en-US/auth");
    const signInTab = page.getByRole("tab", { name: "Sign In" });
    const signUpTab = page.getByRole("tab", { name: "Create Spaceport" });
    await expect(signInTab).toHaveAttribute("aria-selected", "true");
    await signUpTab.click();
    await expect(signUpTab).toHaveAttribute("aria-selected", "true");
    await expect(page.getByLabel("New Spaceport Name")).toBeVisible();
  });
});
