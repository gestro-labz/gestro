import { expect, test } from "@playwright/test";

test.describe("Crew Roster CRUD & Launch Gate Webhooks (TST-E2E-003)", () => {
  test("supports full Crew Roster CRUD lifecycle and SSRF-protected Launch Gate Webhooks", async ({
    page,
  }) => {
    await page.goto("/en-US/mission-control");

    const crewSection = page.locator(
      'section[aria-labelledby="crew-capacity-heading"]'
    );
    const webhooksSection = page.locator(
      'section[aria-labelledby="gate-webhooks-heading"]'
    );

    // 1. Add a Crew Member
    await crewSection.getByRole("button", { name: "Add Crew Member" }).click();
    await crewSection.getByLabel("Callsign").fill("Telemetry-E2E");
    await crewSection.getByLabel("Max Capacity Points (1-50)").fill("14");
    await crewSection.getByRole("button", { name: "Save Crew Member" }).click();
    await expect(
      crewSection.getByRole("heading", { name: "Telemetry-E2E" })
    ).toBeVisible();

    // 2. Edit Crew Member capacity
    await crewSection
      .getByRole("button", { name: "Edit crew member: Telemetry-E2E" })
      .click();
    await crewSection.getByLabel("Max Capacity Points (1-50)").fill("22");
    await crewSection.getByRole("button", { name: "Update Crew" }).click();
    await expect(crewSection.getByText("Capacity: 0/22 pts")).toBeVisible();

    // 3. Remove Crew Member
    await crewSection
      .getByRole("button", { name: "Remove crew member: Telemetry-E2E" })
      .click();
    await expect(
      crewSection.getByRole("heading", { name: "Telemetry-E2E" })
    ).toHaveCount(0);

    // 4. Reject SSRF localhost webhook URL
    await webhooksSection.getByRole("button", { name: "Add Webhook" }).click();
    await webhooksSection.getByLabel("Webhook Label").fill("E2E Gate Alerts");
    await webhooksSection
      .getByLabel("HTTPS Endpoint URL")
      .fill("https://localhost/internal-hook");
    await webhooksSection.getByRole("button", { name: "Save Webhook" }).click();
    await expect(webhooksSection.getByRole("alert")).toContainText(
      /SSRF protection/i
    );

    // 5. Register valid HTTPS webhook and trigger delivery log by cycling LaunchGate
    await webhooksSection
      .getByLabel("HTTPS Endpoint URL")
      .fill("https://hooks.example.com/gestro-e2e");
    await webhooksSection.getByRole("button", { name: "Save Webhook" }).click();
    await expect(
      webhooksSection.getByText("https://hooks.example.com/gestro-e2e")
    ).toBeVisible();

    await page
      .getByRole("button", {
        name: /WCAG 2\.2 AA Keyboard & Contrast Sign-Off/i,
      })
      .click();
    await expect(
      webhooksSection.getByText(/Queued \(HOLD -> GO\)/i)
    ).toBeVisible();

    // 6. Pause and delete webhook
    await webhooksSection.getByRole("button", { name: "Pause" }).click();
    await expect(webhooksSection.getByText("Paused")).toBeVisible();
    await webhooksSection
      .getByRole("button", { name: "Delete webhook: E2E Gate Alerts" })
      .click();
    await expect(
      webhooksSection.getByText("https://hooks.example.com/gestro-e2e")
    ).toHaveCount(0);
  });
});
