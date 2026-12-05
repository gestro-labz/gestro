import { z } from "zod";
import { validateWebhookUrl } from "@/domain/webhooks";

const TRACEABILITY_REF_REGEX = /^(REQ|ADR|BC|TST)-[A-Z0-9-]+$/i;

export const PayloadTypeSchema = z.enum([
  "feature",
  "task",
  "defect",
  "doc",
  "gate_evidence",
  "risk",
]);

export const PayloadPrioritySchema = z.enum([
  "critical",
  "high",
  "medium",
  "low",
]);

export const MethodologyLensSchema = z.enum([
  "kanban",
  "scrum",
  "waterfall",
  "hybrid",
]);

export const CreatePayloadInputSchema = z.object({
  title: z.string().trim().min(3, "titleLength").max(120, "titleLength"),
  summary: z.string().trim().max(280, "summaryLength"),
  payloadType: PayloadTypeSchema,
  priority: PayloadPrioritySchema,
  estimatePoints: z.number().int("estimateRange").min(0, "estimateRange").max(100, "estimateRange"),
  stageId: z.string().trim().min(1, "stageRequired"),
  assigneeCallsign: z.string().trim().min(2, "assigneeRequired").max(40, "assigneeRequired"),
  traceabilityRefs: z.array(
    z.string().trim().regex(TRACEABILITY_REF_REGEX, "traceabilityFormat")
  ),
});

export const MethodologyProfilePatchSchema = z.object({
  primaryLens: MethodologyLensSchema.optional(),
  enforceWipLimits: z.boolean().optional(),
  requireSequentialGates: z.boolean().optional(),
});

export const CreateMissionInputSchema = z.object({
  title: z.string().trim().min(3, "titleLength").max(100, "titleLength"),
  subtitle: z.string().trim().max(240, "subtitleLength"),
  primaryLens: MethodologyLensSchema,
  enforceWipLimits: z.boolean(),
  requireSequentialGates: z.boolean(),
  sprintCadenceDays: z
    .number()
    .int("cadenceRange")
    .min(7, "cadenceRange")
    .max(30, "cadenceRange"),
});

export const GateCategorySchema = z.enum(["dev", "docs", "qa", "security"]);

export const ArtifactTypeSchema = z.enum([
  "spec",
  "adr",
  "diagram",
  "qa_report",
  "runbook",
  "evidence",
]);

export const OverrideLaunchGateInputSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(10, "overrideReasonLength")
    .max(240, "overrideReasonLength"),
});

export const CreateMissionArtifactInputSchema = z.object({
  title: z.string().trim().min(3, "titleLength").max(120, "titleLength"),
  artifactType: ArtifactTypeSchema,
  artifactUrl: z
    .string()
    .trim()
    .min(1, "invalidWebhookUrl")
    .superRefine((val, ctx) => {
      const check = validateWebhookUrl(val);
      if (!check.valid) {
        const message =
          check.reason === "https_required"
            ? "httpsRequired"
            : check.reason === "private_network_blocked"
              ? "privateNetworkBlocked"
              : "invalidWebhookUrl";
        ctx.addIssue({
          code: "custom",
          message,
        });
      }
    }),
  launchGateId: z.string().nullable(),
  traceabilityRef: z
    .string()
    .trim()
    .refine(
      (val) => val.length === 0 || TRACEABILITY_REF_REGEX.test(val),
      "traceabilityFormat"
    ),
});

export const GateStatusSchema = z.enum(["go", "hold", "scrub"]);

export const MissionStatusSchema = z.enum([
  "pre_launch",
  "countdown",
  "in_orbit",
  "mission_complete",
  "scrubbed",
]);

export const BudgetCurrencySchema = z.enum(["USD", "BRL", "EUR"]);

export const StageModeSchema = z.enum(["iterative", "phase_gate"]);

export const UpdateMissionBudgetInputSchema = z.object({
  plannedCents: z
    .number()
    .int("budgetRange")
    .min(0, "budgetRange")
    .max(100_000_000_000, "budgetRange"),
  spentCents: z
    .number()
    .int("budgetRange")
    .min(0, "budgetRange")
    .max(100_000_000_000, "budgetRange"),
  currency: BudgetCurrencySchema,
  plannedEffortPoints: z
    .number()
    .int("effortRange")
    .min(0, "effortRange")
    .max(1000, "effortRange"),
});

export const UpdateFlightStageInputSchema = z.object({
  wipLimit: z
    .number()
    .int("wipLimitRange")
    .min(1, "wipLimitRange")
    .max(20, "wipLimitRange")
    .nullable(),
  stageMode: StageModeSchema,
});

export const SpaceportRoleSchema = z.enum([
  "commander",
  "flight_director",
  "architect",
  "crew",
  "qa_officer",
  "observer",
]);

export const CreateCrewMemberInputSchema = z.object({
  callsign: z
    .string()
    .trim()
    .min(2, "callsignLength")
    .max(40, "callsignLength"),
  role: SpaceportRoleSchema,
  maxCapacityPoints: z
    .number()
    .int("capacityRange")
    .min(1, "capacityRange")
    .max(50, "capacityRange"),
});

export const UpdateCrewMemberInputSchema = CreateCrewMemberInputSchema;

export const CreateGateWebhookInputSchema = z.object({
  label: z
    .string()
    .trim()
    .min(2, "webhookLabelLength")
    .max(80, "webhookLabelLength"),
  targetUrl: z
    .string()
    .trim()
    .min(1, "invalidWebhookUrl")
    .superRefine((val, ctx) => {
      const check = validateWebhookUrl(val);
      if (!check.valid) {
        const message =
          check.reason === "https_required"
            ? "httpsRequired"
            : check.reason === "private_network_blocked"
              ? "privateNetworkBlocked"
              : "invalidWebhookUrl";
        ctx.addIssue({
          code: "custom",
          message,
        });
      }
    }),
  subscribedStatuses: z
    .array(GateStatusSchema)
    .min(1, "subscribedStatusesRequired"),
});

export const UpdatePayloadInputSchema = z.object({
  title: z.string().trim().min(3, "titleLength").max(120, "titleLength"),
  summary: z.string().trim().max(280, "summaryLength"),
  priority: PayloadPrioritySchema,
  estimatePoints: z
    .number()
    .int("estimateRange")
    .min(0, "estimateRange")
    .max(100, "estimateRange"),
  assigneeCallsign: z
    .string()
    .trim()
    .min(2, "assigneeRequired")
    .max(40, "assigneeRequired"),
});

export const CreateLaunchGateInputSchema = z.object({
  category: GateCategorySchema,
  title: z.string().trim().min(3, "gateTitleLength").max(120, "gateTitleLength"),
  stageId: z.string().nullable(),
  isMandatory: z.boolean(),
});

export function parseTraceabilityRefs(raw: string): string[] {
  return raw
    .split(",")
    .map((token) => token.trim().toUpperCase())
    .filter((token) => token.length > 0);
}
