import { expect, test } from "@playwright/test";

test.describe("Artifacts Vault, Gate Overrides & Milestones (TST-E2E-004)", () => {
  test("verifies Verified Engineering Milestones, Gate Override with reason, and SSRF-safe Artifact Vault", async ({
    page,
  }) => {
    await page.goto("/en-US/mission-control");

    const milestonesSection = page.locator(
      'section[aria-labelledby="milestones-heading"]',
    );
    const artifactsSection = page.locator(
      'section[aria-labelledby="artifacts-vault-heading"]',
    );
    const gatesSection = page.locator(
      'section[aria-labelledby="launch-gates-heading"]',
    );

    // 1. Milestones strip renders factual status
    await expect(
      milestonesSection.getByText("Zero-Blocker Corridor"),
    ).toBeVisible();
    await expect(
      milestonesSection.getByText("Evidence Vault Ready"),
    ).toBeVisible();

    // 2. Override a non-Go gate with justification
    await gatesSection
      .getByRole("button", {
        name: "Override with Reason",
      })
      .first()
      .click();
    await gatesSection
      .getByLabel("Justification")
      .fill("Compensating manual AA contrast check completed by QA-Lead-01.");
    await gatesSection
      .getByRole("button", { name: "Confirm Override (Go)" })
      .click();
    await expect(
      gatesSection.getByText(/Compensating manual AA contrast check/i),
    ).toBeVisible();

    // 3. Reject SSRF artifact URL and attach valid HTTPS artifact
    await artifactsSection
      .getByRole("button", { name: "Attach Artifact" })
      .click();
    await artifactsSection
      .getByLabel("Artifact Title")
      .fill("E2E SAD Verification Diagram");
    await artifactsSection
      .getByLabel("HTTPS Artifact URL")
      .fill("https://127.0.0.1/internal-spec");
    await artifactsSection
      .getByRole("button", { name: "Save Artifact" })
      .click();
    await expect(artifactsSection.getByRole("alert")).toContainText(
      /SSRF protection/i,
    );

    await artifactsSection
      .getByLabel("HTTPS Artifact URL")
      .fill("https://docs.example.com/e2e-sad-diagram");
    await artifactsSection
      .getByLabel("Traceability Ref (Optional)")
      .fill("ADR-0005");
    await artifactsSection
      .getByRole("button", { name: "Save Artifact" })
      .click();
    await expect(
      artifactsSection.getByRole("heading", {
        name: "E2E SAD Verification Diagram",
      }),
    ).toBeVisible();

    // 4. Remove temporary artifact cleanly
    await artifactsSection
      .getByRole("button", {
        name: "Remove artifact: E2E SAD Verification Diagram",
      })
      .click();
    await expect(
      artifactsSection.getByRole("heading", {
        name: "E2E SAD Verification Diagram",
      }),
    ).toHaveCount(0);
  });
});
