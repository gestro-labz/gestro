
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "audit_events": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"entity_id": string,"entity_type": string,"id": string,"metadata": NonNullable<Json>,"spaceport_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"entity_id": string,"entity_type": string,"id"?: string,"metadata"?: NonNullable<Json>,"spaceport_id": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string,"entity_type"?: string,"id"?: string,"metadata"?: NonNullable<Json>,"spaceport_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_events_spaceport_id_fkey"
      columns: ["spaceport_id"]
isOneToOne: false
      referencedRelation: "spaceports"
      referencedColumns: ["id"]
    }
                  ]
                },"flight_stages": {
                  Row: {
                    "created_at": string,"id": string,"mission_id": string,"name": string,"phase_dependency_id": string | null,"position": number,"schedule_window": NonNullable<Json>,"spaceport_id": string,"stage_key": string,"stage_kind": string,"stage_mode": string,"wip_limit": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"mission_id": string,"name": string,"phase_dependency_id"?: string | null,"position": number,"schedule_window"?: NonNullable<Json>,"spaceport_id": string,"stage_key": string,"stage_kind"?: string,"stage_mode"?: string,"wip_limit"?: number | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"mission_id"?: string,"name"?: string,"phase_dependency_id"?: string | null,"position"?: number,"schedule_window"?: NonNullable<Json>,"spaceport_id"?: string,"stage_key"?: string,"stage_kind"?: string,"stage_mode"?: string,"wip_limit"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "flight_stages_mission_id_fkey"
      columns: ["mission_id"]
isOneToOne: false
      referencedRelation: "missions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "flight_stages_phase_dependency_id_fkey"
      columns: ["phase_dependency_id"]
isOneToOne: false
      referencedRelation: "flight_stages"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "flight_stages_spaceport_id_fkey"
      columns: ["spaceport_id"]
isOneToOne: false
      referencedRelation: "spaceports"
      referencedColumns: ["id"]
    }
                  ]
                },"gate_webhook_deliveries": {
                  Row: {
                    "created_at": string,"delivery_status": string,"gate_id": string,"gate_title": string,"http_status": number | null,"id": string,"mission_id": string,"next_status": string,"previous_status": string,"response_summary": string,"spaceport_id": string,"webhook_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"delivery_status": string,"gate_id": string,"gate_title": string,"http_status"?: number | null,"id"?: string,"mission_id": string,"next_status": string,"previous_status": string,"response_summary"?: string,"spaceport_id": string,"webhook_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"delivery_status"?: string,"gate_id"?: string,"gate_title"?: string,"http_status"?: number | null,"id"?: string,"mission_id"?: string,"next_status"?: string,"previous_status"?: string,"response_summary"?: string,"spaceport_id"?: string,"webhook_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "gate_webhook_deliveries_gate_id_fkey"
      columns: ["gate_id"]
isOneToOne: false
      referencedRelation: "launch_gates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gate_webhook_deliveries_mission_id_fkey"
      columns: ["mission_id"]
isOneToOne: false
      referencedRelation: "missions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gate_webhook_deliveries_spaceport_id_fkey"
      columns: ["spaceport_id"]
isOneToOne: false
      referencedRelation: "spaceports"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "gate_webhook_deliveries_webhook_id_fkey"
      columns: ["webhook_id"]
isOneToOne: false
      referencedRelation: "gate_webhooks"
      referencedColumns: ["id"]
    }
                  ]
                },"gate_webhooks": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"is_active": boolean,"label": string,"signing_secret": string,"spaceport_id": string,"subscribed_statuses": (string)[],"target_url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"label": string,"signing_secret"?: string,"spaceport_id": string,"subscribed_statuses"?: (string)[],"target_url": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"is_active"?: boolean,"label"?: string,"signing_secret"?: string,"spaceport_id"?: string,"subscribed_statuses"?: (string)[],"target_url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "gate_webhooks_spaceport_id_fkey"
      columns: ["spaceport_id"]
isOneToOne: false
      referencedRelation: "spaceports"
      referencedColumns: ["id"]
    }
                  ]
                },"launch_gates": {
                  Row: {
                    "category": string,"created_at": string,"gate_status": string,"id": string,"is_mandatory": boolean,"mission_id": string,"overridden_at": string | null,"overridden_by": string | null,"override_reason": string | null,"spaceport_id": string,"stage_id": string | null,"title": string,"verified_at": string | null,"verified_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "category": string,"created_at"?: string,"gate_status"?: string,"id"?: string,"is_mandatory"?: boolean,"mission_id": string,"overridden_at"?: string | null,"overridden_by"?: string | null,"override_reason"?: string | null,"spaceport_id": string,"stage_id"?: string | null,"title": string,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Update: {
                    "category"?: string,"created_at"?: string,"gate_status"?: string,"id"?: string,"is_mandatory"?: boolean,"mission_id"?: string,"overridden_at"?: string | null,"overridden_by"?: string | null,"override_reason"?: string | null,"spaceport_id"?: string,"stage_id"?: string | null,"title"?: string,"verified_at"?: string | null,"verified_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "launch_gates_mission_id_fkey"
      columns: ["mission_id"]
isOneToOne: false
      referencedRelation: "missions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "launch_gates_spaceport_id_fkey"
      columns: ["spaceport_id"]
isOneToOne: false
      referencedRelation: "spaceports"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "launch_gates_stage_id_fkey"
      columns: ["stage_id"]
isOneToOne: false
      referencedRelation: "flight_stages"
      referencedColumns: ["id"]
    }
                  ]
                },"mission_artifacts": {
                  Row: {
                    "artifact_type": string,"artifact_url": string,"created_at": string,"created_by": string | null,"id": string,"launch_gate_id": string | null,"mission_id": string,"spaceport_id": string,"title": string,"traceability_ref": string
                  }
                  ComputedFields: never
                  Insert: {
                    "artifact_type": string,"artifact_url": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"launch_gate_id"?: string | null,"mission_id": string,"spaceport_id": string,"title": string,"traceability_ref"?: string
                  }
                  Update: {
                    "artifact_type"?: string,"artifact_url"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"launch_gate_id"?: string | null,"mission_id"?: string,"spaceport_id"?: string,"title"?: string,"traceability_ref"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "mission_artifacts_launch_gate_id_fkey"
      columns: ["launch_gate_id"]
isOneToOne: false
      referencedRelation: "launch_gates"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "mission_artifacts_mission_id_fkey"
      columns: ["mission_id"]
isOneToOne: false
      referencedRelation: "missions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "mission_artifacts_spaceport_id_fkey"
      columns: ["spaceport_id"]
isOneToOne: false
      referencedRelation: "spaceports"
      referencedColumns: ["id"]
    }
                  ]
                },"missions": {
                  Row: {
                    "active_lens": string,"budget_currency": string,"budget_planned_cents": number,"budget_spent_cents": number,"created_at": string,"description": string,"id": string,"methodology_profile": NonNullable<Json>,"mission_code": string,"name": string,"planned_effort_points": number,"program_id": string,"spaceport_id": string,"status": string,"target_launch_at": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active_lens"?: string,"budget_currency"?: string,"budget_planned_cents"?: number,"budget_spent_cents"?: number,"created_at"?: string,"description"?: string,"id"?: string,"methodology_profile"?: NonNullable<Json>,"mission_code": string,"name": string,"planned_effort_points"?: number,"program_id": string,"spaceport_id": string,"status"?: string,"target_launch_at"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "active_lens"?: string,"budget_currency"?: string,"budget_planned_cents"?: number,"budget_spent_cents"?: number,"created_at"?: string,"description"?: string,"id"?: string,"methodology_profile"?: NonNullable<Json>,"mission_code"?: string,"name"?: string,"planned_effort_points"?: number,"program_id"?: string,"spaceport_id"?: string,"status"?: string,"target_launch_at"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "missions_program_id_fkey"
      columns: ["program_id"]
isOneToOne: false
      referencedRelation: "programs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "missions_spaceport_id_fkey"
      columns: ["spaceport_id"]
isOneToOne: false
      referencedRelation: "spaceports"
      referencedColumns: ["id"]
    }
                  ]
                },"payload_items": {
                  Row: {
                    "assignee_callsign": string,"assignee_id": string | null,"created_at": string,"created_by": string | null,"estimate_points": number,"id": string,"is_blocked": boolean,"mission_id": string,"payload_code": string,"payload_type": string,"priority": string,"spaceport_id": string,"stage_id": string,"summary": string,"title": string,"traceability_refs": NonNullable<Json>,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignee_callsign"?: string,"assignee_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"estimate_points"?: number,"id"?: string,"is_blocked"?: boolean,"mission_id": string,"payload_code": string,"payload_type"?: string,"priority"?: string,"spaceport_id": string,"stage_id": string,"summary"?: string,"title": string,"traceability_refs"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Update: {
                    "assignee_callsign"?: string,"assignee_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"estimate_points"?: number,"id"?: string,"is_blocked"?: boolean,"mission_id"?: string,"payload_code"?: string,"payload_type"?: string,"priority"?: string,"spaceport_id"?: string,"stage_id"?: string,"summary"?: string,"title"?: string,"traceability_refs"?: NonNullable<Json>,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payload_items_mission_id_fkey"
      columns: ["mission_id"]
isOneToOne: false
      referencedRelation: "missions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payload_items_spaceport_id_fkey"
      columns: ["spaceport_id"]
isOneToOne: false
      referencedRelation: "spaceports"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payload_items_stage_id_fkey"
      columns: ["stage_id"]
isOneToOne: false
      referencedRelation: "flight_stages"
      referencedColumns: ["id"]
    }
                  ]
                },"programs": {
                  Row: {
                    "code": string,"created_at": string,"description": string,"id": string,"name": string,"spaceport_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"description"?: string,"id"?: string,"name": string,"spaceport_id": string,"updated_at"?: string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"description"?: string,"id"?: string,"name"?: string,"spaceport_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "programs_spaceport_id_fkey"
      columns: ["spaceport_id"]
isOneToOne: false
      referencedRelation: "spaceports"
      referencedColumns: ["id"]
    }
                  ]
                },"spaceport_members": {
                  Row: {
                    "callsign": string,"capacity_percent": number,"created_at": string,"id": string,"max_capacity_points": number,"role": string,"spaceport_id": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "callsign"?: string,"capacity_percent"?: number,"created_at"?: string,"id"?: string,"max_capacity_points"?: number,"role": string,"spaceport_id": string,"user_id"?: string | null
                  }
                  Update: {
                    "callsign"?: string,"capacity_percent"?: number,"created_at"?: string,"id"?: string,"max_capacity_points"?: number,"role"?: string,"spaceport_id"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "spaceport_members_spaceport_id_fkey"
      columns: ["spaceport_id"]
isOneToOne: false
      referencedRelation: "spaceports"
      referencedColumns: ["id"]
    }
                  ]
                },"spaceports": {
                  Row: {
                    "created_at": string,"created_by": string | null,"default_locale": string,"id": string,"name": string,"slug": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"default_locale"?: string,"id"?: string,"name": string,"slug": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"default_locale"?: string,"id"?: string,"name"?: string,"slug"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "bootstrap_user_spaceport":
{ Args: { "spaceport_name": string,"spaceport_slug": string,"user_callsign"?: string }; Returns: string
                           },
"has_spaceport_role":
{ Args: { "allowed_roles": (string)[],"target_spaceport_id": string }; Returns: boolean
                           },
"is_spaceport_member":
{ Args: { "target_spaceport_id": string }; Returns: boolean
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
