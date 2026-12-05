import type { Mission } from "@/domain/types";

/**
 * Repository port decoupling Application/UI layers from persistence details
 * (in-memory/localStorage Phase 1 vs. Supabase PostgreSQL RLS live binding).
 */
export interface MissionRepository {
  listMissions(): Promise<readonly Mission[]>;
  getActiveMission(): Promise<Mission>;
  saveMission(mission: Mission): Promise<void>;
}
