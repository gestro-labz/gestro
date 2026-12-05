import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PortfolioOverview } from "@/components/portfolio/PortfolioOverview";
import { createSpaceportMissions } from "@/domain/fixtures";
import enUS from "@/i18n/dictionaries/en-US.json";
import { clearSpaceportStorageCache } from "@/infrastructure/persistence/spaceport-store";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

describe("PortfolioOverview (TST-CMP-002)", () => {
  beforeEach(() => {
    clearSpaceportStorageCache();
    pushMock.mockReset();
  });

  it("renders all 3 baseline missions, aggregate KPIs, and Spaceport-wide Crew Capacity Deck", () => {
    const missions = createSpaceportMissions();
    render(
      <PortfolioOverview
        initialMissions={missions}
        dict={enUS}
        lang="en-US"
      />
    );

    expect(
      screen.getByRole("heading", { name: enUS.sampleMission.title })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: enUS.sampleMissions.gsl02.title })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: enUS.sampleMissions.gsl03.title })
    ).toBeInTheDocument();
    expect(
      screen.getByText(enUS.missionControl.crewPanel.heading)
    ).toBeInTheDocument();
  });

  it("commissions a new GSL-04 mission via Zod-validated form", () => {
    const missions = createSpaceportMissions();
    render(
      <PortfolioOverview
        initialMissions={missions}
        dict={enUS}
        lang="en-US"
      />
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: enUS.portfolio.newMissionButton,
      })
    );

    fireEvent.change(
      screen.getByLabelText(enUS.portfolio.createMission.titleLabel),
      { target: { value: "Orbital AI Co-Pilot v0.2" } }
    );
    fireEvent.change(
      screen.getByLabelText(enUS.portfolio.createMission.subtitleLabel),
      { target: { value: "Predictive launch readiness diagnostics." } }
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: enUS.portfolio.createMission.submit,
      })
    );

    expect(screen.getByText("GSL-04")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Orbital AI Co-Pilot v0.2" })
    ).toBeInTheDocument();
  });
});
