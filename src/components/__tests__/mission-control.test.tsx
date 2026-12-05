import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MissionControlWorkbench } from "@/components/mission-control/MissionControlWorkbench";
import { createSpaceportMissions } from "@/domain/fixtures";
import enUS from "@/i18n/dictionaries/en-US.json";
import { clearSpaceportStorageCache } from "@/infrastructure/persistence/spaceport-store";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

describe("MissionControlWorkbench (TST-CMP-001)", () => {
  beforeEach(() => {
    clearSpaceportStorageCache();
  });

  it("renders Launch Readiness meter, tablist, Crew Capacity Deck, and switches across all 4 methodology lenses", () => {
    const missions = createSpaceportMissions();
    render(<MissionControlWorkbench initialMissions={missions} dict={enUS} />);

    const meters = screen.getAllByRole("meter");
    const missionMeter = meters[0];
    expect(missionMeter).toHaveAttribute("aria-valuemin", "0");
    expect(missionMeter).toHaveAttribute("aria-valuemax", "100");

    expect(
      screen.getByText(enUS.missionControl.crewPanel.heading)
    ).toBeInTheDocument();

    const tablist = screen.getByRole("tablist");
    expect(tablist).toBeInTheDocument();

    const kanbanTab = screen.getByRole("tab", { name: "Kanban" });
    const scrumTab = screen.getByRole("tab", { name: "Scrum" });
    const waterfallTab = screen.getByRole("tab", { name: "Waterfall" });
    const hybridTab = screen.getByRole("tab", { name: "Hybrid" });

    expect(hybridTab).toHaveAttribute("aria-selected", "true");

    fireEvent.click(kanbanTab);
    expect(kanbanTab).toHaveAttribute("aria-selected", "true");
    expect(
      screen.getByText(enUS.missionControl.lenses.kanban.description)
    ).toBeInTheDocument();

    fireEvent.click(scrumTab);
    expect(scrumTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText(/Sprint Orbit 01/i)).toBeInTheDocument();

    fireEvent.click(waterfallTab);
    expect(waterfallTab).toHaveAttribute("aria-selected", "true");
    expect(
      screen.getByText(
        new RegExp(enUS.missionControl.waterfallStrip.phasesTotal, "i")
      )
    ).toBeInTheDocument();
  });

  it("updates readiness score when toggling a LaunchGate and advancing payloads", () => {
    const missions = createSpaceportMissions();
    render(<MissionControlWorkbench initialMissions={missions} dict={enUS} />);

    const getMissionMeter = () =>
      screen.getByRole("meter", {
        name: enUS.missionControl.readinessLabel,
      });

    const initialScore = Number(getMissionMeter().getAttribute("aria-valuenow"));

    const a11yGateBtn = screen.getByRole("button", {
      name: new RegExp(enUS.sampleMission.gates.qaA11yContrast, "i"),
    });
    fireEvent.click(a11yGateBtn);

    const updatedScore = Number(getMissionMeter().getAttribute("aria-valuenow"));
    expect(updatedScore).toBeGreaterThan(initialScore);

    const advanceBtn = screen.getByRole("button", {
      name: /Advance stage: PAY-105/i,
    });
    fireEvent.click(advanceBtn);
    expect(
      Number(getMissionMeter().getAttribute("aria-valuenow"))
    ).toBeGreaterThanOrEqual(updatedScore);
  });

  it("creates payloads, filters, toggles policies, switches missions, and logs audit events", () => {
    const missions = createSpaceportMissions();
    render(<MissionControlWorkbench initialMissions={missions} dict={enUS} />);

    fireEvent.click(
      screen.getByRole("button", {
        name: enUS.missionControl.toolbar.newPayloadButton,
      })
    );

    fireEvent.change(
      screen.getByLabelText(enUS.missionControl.createPayload.titleLabel),
      { target: { value: "Verify Live Policy Telemetry" } }
    );
    fireEvent.change(
      screen.getByLabelText(enUS.missionControl.createPayload.summaryLabel),
      { target: { value: "Ensure live WIP switches recalculate stage alerts." } }
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: enUS.missionControl.createPayload.submit,
      })
    );

    expect(screen.getAllByText("PAY-109")).toHaveLength(2);
    expect(
      screen.getByRole("heading", { name: "Verify Live Policy Telemetry" })
    ).toBeInTheDocument();
    expect(
      screen.getByText(enUS.missionControl.auditPanel.actions.payload_created)
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", {
        name: enUS.missionControl.toolbar.onlyBlocked,
      })
    );
    expect(screen.getByText("Showing 1 of 9 payloads")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", {
        name: enUS.missionControl.toolbar.clearFilters,
      })
    );
    expect(screen.getByText("Showing 9 of 9 payloads")).toBeInTheDocument();

    const wipPolicyBtn = screen.getByRole("button", {
      name: new RegExp(enUS.missionControl.policies.enforceWipLimits, "i"),
    });
    expect(wipPolicyBtn).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(wipPolicyBtn);
    expect(wipPolicyBtn).toHaveAttribute("aria-pressed", "false");

    // Switch active mission from GSL-01 to GSL-02
    fireEvent.change(
      screen.getByLabelText(
        new RegExp(enUS.missionControl.missionSelectorLabel, "i")
      ),
      { target: { value: "mission-gsl-02" } }
    );
    expect(
      screen.getByRole("heading", {
        name: enUS.sampleMissions.gsl02.title,
      })
    ).toBeInTheDocument();
  });

  it("renders intelligent diagnostics, edits a payload inline, and creates a LaunchGate", () => {
    const missions = createSpaceportMissions();
    render(<MissionControlWorkbench initialMissions={missions} dict={enUS} />);

    expect(
      screen.getByText(enUS.missionControl.diagnostics.heading)
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        enUS.missionControl.diagnostics.codes.blocked_payloads.title
      )
    ).toBeInTheDocument();

    // Edit PAY-105 inline
    fireEvent.click(
      screen.getByRole("button", {
        name: `${enUS.missionControl.editPayload.editButton}: PAY-105`,
      })
    );
    const titleInput = screen.getByDisplayValue(
      enUS.sampleMission.payloads.pay105Title
    );
    fireEvent.change(titleInput, {
      target: { value: "Updated Lens Projection Engine" },
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: enUS.missionControl.editPayload.save,
      })
    );
    expect(
      screen.getByRole("heading", { name: "Updated Lens Projection Engine" })
    ).toBeInTheDocument();

    // Add a custom Launch Gate
    fireEvent.click(
      screen.getByRole("button", {
        name: enUS.missionControl.createGate.newGateButton,
      })
    );
    fireEvent.change(
      screen.getByLabelText(enUS.missionControl.createGate.titleLabel),
      { target: { value: "Verify HSTS & CSP Edge Policies" } }
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: enUS.missionControl.createGate.submit,
      })
    );
    expect(
      screen.getAllByText("Verify HSTS & CSP Edge Policies")
    ).toHaveLength(2);
  });

  it("supports Crew Roster CRUD and Launch Gate Webhook notifications", async () => {
    const missions = createSpaceportMissions();
    render(<MissionControlWorkbench initialMissions={missions} dict={enUS} />);

    // Add a crew member
    fireEvent.click(
      screen.getByRole("button", {
        name: enUS.missionControl.crewPanel.addButton,
      })
    );
    fireEvent.change(
      screen.getByLabelText(enUS.missionControl.crewPanel.callsignLabel),
      { target: { value: "Telemetry-09" } }
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: enUS.missionControl.crewPanel.saveAdd,
      })
    );
    expect(
      await screen.findByRole("heading", { name: "Telemetry-09" })
    ).toBeInTheDocument();

    // Edit Telemetry-09 capacity
    fireEvent.click(
      screen.getByRole("button", {
        name: `${enUS.missionControl.crewPanel.editButton}: Telemetry-09`,
      })
    );
    fireEvent.change(
      screen.getByLabelText(enUS.missionControl.crewPanel.capacityInputLabel),
      { target: { value: "20" } }
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: enUS.missionControl.crewPanel.saveEdit,
      })
    );
    expect(await screen.findByText(/Capacity: 0\/20 pts/i)).toBeInTheDocument();

    // Register a Gate Webhook and verify delivery log entry when cycling a Launch Gate
    fireEvent.click(
      screen.getByRole("button", {
        name: enUS.missionControl.webhooksPanel.addButton,
      })
    );
    fireEvent.change(
      screen.getByLabelText(enUS.missionControl.webhooksPanel.labelInput),
      { target: { value: "SecOps Pager" } }
    );
    fireEvent.change(
      screen.getByLabelText(enUS.missionControl.webhooksPanel.urlInput),
      { target: { value: "https://hooks.example.com/gestro" } }
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: enUS.missionControl.webhooksPanel.submit,
      })
    );
    const matchedUrls = await screen.findAllByText(
      "https://hooks.example.com/gestro"
    );
    expect(matchedUrls.length).toBeGreaterThanOrEqual(1);

    fireEvent.click(
      screen.getByRole("button", {
        name: new RegExp(enUS.sampleMission.gates.qaA11yContrast, "i"),
      })
    );

    expect(
      await screen.findByText(/Queued \(HOLD -> GO\)/i)
    ).toBeInTheDocument();

    // Remove Telemetry-09
    fireEvent.click(
      screen.getByRole("button", {
        name: `${enUS.missionControl.crewPanel.deleteButton}: Telemetry-09`,
      })
    );
    expect(screen.queryByRole("heading", { name: "Telemetry-09" })).toBeNull();
  });

  it("supports Launch Gate Override with justification, Mission Artifacts Vault, and Milestones", async () => {
    const missions = createSpaceportMissions();
    render(<MissionControlWorkbench initialMissions={missions} dict={enUS} />);

    expect(
      screen.getByText(enUS.missionControl.milestonesPanel.heading)
    ).toBeInTheDocument();

    // Override a pending LaunchGate with reason
    fireEvent.click(
      screen.getAllByRole("button", {
        name: enUS.missionControl.gateOverride.button,
      })[0]!
    );
    fireEvent.change(
      screen.getByLabelText(enUS.missionControl.gateOverride.reasonLabel),
      {
        target: {
          value:
            "Contrast verified manually; automated axe run scheduled post-release.",
        },
      }
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: enUS.missionControl.gateOverride.submit,
      })
    );
    expect(
      (await screen.findAllByText(/Contrast verified manually/i)).length
    ).toBeGreaterThanOrEqual(1);

    // Attach and remove a Mission Artifact
    fireEvent.click(
      screen.getByRole("button", {
        name: enUS.missionControl.artifactsPanel.addButton,
      })
    );
    fireEvent.change(
      screen.getByLabelText(enUS.missionControl.artifactsPanel.titleLabel),
      { target: { value: "WCAG 2.2 AA Sign-Off PDF" } }
    );
    fireEvent.change(
      screen.getByLabelText(enUS.missionControl.artifactsPanel.urlLabel),
      { target: { value: "https://docs.example.com/wcag-signoff" } }
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: enUS.missionControl.artifactsPanel.submit,
      })
    );
    expect(
      await screen.findByRole("heading", { name: "WCAG 2.2 AA Sign-Off PDF" })
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", {
        name: `${enUS.missionControl.artifactsPanel.deleteButton}: WCAG 2.2 AA Sign-Off PDF`,
      })
    );
    expect(
      screen.queryByRole("heading", { name: "WCAG 2.2 AA Sign-Off PDF" })
    ).toBeNull();
  });

  it("enforces lifecycle gate guardrail, edits budget envelope, and configures stage WIP inline", async () => {
    render(
      <MissionControlWorkbench
        initialMissions={createSpaceportMissions()}
        dict={enUS}
      />
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: enUS.missionControl.lifecyclePanel.statuses.in_orbit,
      })
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      enUS.missionControl.lifecyclePanel.errors.gates_not_nominal
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: enUS.missionControl.lifecyclePanel.editBudgetButton,
      })
    );
    fireEvent.change(
      screen.getByLabelText(enUS.missionControl.lifecyclePanel.plannedBudgetLabel),
      { target: { value: "100000" } }
    );
    fireEvent.change(
      screen.getByLabelText(enUS.missionControl.lifecyclePanel.spentBudgetLabel),
      { target: { value: "110000" } }
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: enUS.missionControl.lifecyclePanel.saveBudgetButton,
      })
    );
    expect((await screen.findAllByText("110%")).length).toBeGreaterThanOrEqual(
      1
    );

    const configButtons = screen.getAllByRole("button", {
      name: enUS.missionControl.stageConfig.button,
    });
    expect(configButtons[0]).toHaveAttribute("aria-describedby");
    fireEvent.click(configButtons[0]!);
    fireEvent.change(
      screen.getByLabelText(enUS.missionControl.stageConfig.wipLabel),
      { target: { value: "7" } }
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: enUS.missionControl.stageConfig.save,
      })
    );
    expect(await screen.findByText(/WIP: \d+\/7/)).toBeInTheDocument();
  });
});
