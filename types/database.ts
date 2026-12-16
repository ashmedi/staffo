export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      cities: {
        Row: {
          id: number
          is_active: boolean
          location: unknown
          name: string
        }
        ComputedFields: never
        Insert: {
          id?: never
          is_active?: boolean
          location: unknown
          name: string
        }
        Update: {
          id?: never
          is_active?: boolean
          location?: unknown
          name?: string
        }
        Relationships: []
      }
      companies: {
        Row: {
          created_at: string
          id: string
          industry_id: number | null
          name: string
          tax_id: string | null
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          industry_id?: number | null
          name: string
          tax_id?: string | null
          verified_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          industry_id?: number | null
          name?: string
          tax_id?: string | null
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "companies_industry_id_fkey"
            columns: ["industry_id"]
            isOneToOne: false
            referencedRelation: "industries"
            referencedColumns: ["id"]
          },
        ]
      }
      company_blocked_workers: {
        Row: {
          company_id: string
          created_at: string
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          worker_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_blocked_workers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_blocked_workers_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "worker_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      company_members: {
        Row: {
          company_id: string
          role: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          role?: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        Update: {
          company_id?: string
          role?: Database["public"]["Enums"]["member_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_members_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      consents: {
        Row: {
          accepted_at: string
          id: number
          kind: string
          user_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          id?: never
          kind: string
          user_id: string
          version: string
        }
        Update: {
          accepted_at?: string
          id?: never
          kind?: string
          user_id?: string
          version?: string
        }
        Relationships: [
          {
            foreignKeyName: "consents_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      industries: {
        Row: {
          id: number
          is_active: boolean
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          id?: never
          is_active?: boolean
          name: string
          slug: string
        }
        Update: {
          id?: never
          is_active?: boolean
          name?: string
          slug?: string
        }
        Relationships: []
      }
      locations: {
        Row: {
          address: string
          city: string
          city_id: number | null
          company_id: string
          created_at: string
          geo: unknown
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          address: string
          city: string
          city_id?: number | null
          company_id: string
          created_at?: string
          geo?: unknown
          id?: string
          name: string
        }
        Update: {
          address?: string
          city?: string
          city_id?: number | null
          company_id?: string
          created_at?: string
          geo?: unknown
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "locations_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "locations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      match_cancellations: {
        Row: {
          cancelled_at: string
          cancelled_by: string
          cancelled_user: string | null
          late: boolean
          match_id: string
          note: string | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string
          cancelled_by: string
          cancelled_user?: string | null
          late: boolean
          match_id: string
          note?: string | null
          reason: string
        }
        Update: {
          cancelled_at?: string
          cancelled_by?: string
          cancelled_user?: string | null
          late?: boolean
          match_id?: string
          note?: string | null
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_cancellations_cancelled_user_fkey"
            columns: ["cancelled_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_cancellations_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: true
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          initiated_by: Database["public"]["Enums"]["match_side"]
          request_id: string
          responded_at: string | null
          status: Database["public"]["Enums"]["match_status"]
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string
          id?: string
          initiated_by: Database["public"]["Enums"]["match_side"]
          request_id: string
          responded_at?: string | null
          status?: Database["public"]["Enums"]["match_status"]
          worker_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          initiated_by?: Database["public"]["Enums"]["match_side"]
          request_id?: string
          responded_at?: string | null
          status?: Database["public"]["Enums"]["match_status"]
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "matches_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "worker_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          error: string | null
          id: string
          kind: string
          sent_at: string | null
          status: string
          ticket_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          error?: string | null
          id?: string
          kind: string
          sent_at?: string | null
          status?: string
          ticket_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          error?: string | null
          id?: string
          kind?: string
          sent_at?: string | null
          status?: string
          ticket_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      positions: {
        Row: {
          id: number
          industry_id: number
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          id?: never
          industry_id: number
          name: string
          slug: string
        }
        Update: {
          id?: never
          industry_id?: number
          name?: string
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "positions_industry_id_fkey"
            columns: ["industry_id"]
            isOneToOne: false
            referencedRelation: "industries"
            referencedColumns: ["id"]
          },
        ]
      }
      private_contacts: {
        Row: {
          phone: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          phone: string
          user_id: string
        }
        Update: {
          phone?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "private_contacts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_path: string | null
          created_at: string
          first_name: string
          id: string
          language: string
          push_enabled: boolean
          role: Database["public"]["Enums"]["app_role"] | null
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          created_at?: string
          first_name: string
          id: string
          language?: string
          push_enabled?: boolean
          role?: Database["public"]["Enums"]["app_role"] | null
        }
        Update: {
          avatar_path?: string | null
          created_at?: string
          first_name?: string
          id?: string
          language?: string
          push_enabled?: boolean
          role?: Database["public"]["Enums"]["app_role"] | null
        }
        Relationships: []
      }
      push_tokens: {
        Row: {
          created_at: string
          last_seen_at: string
          platform: string
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          last_seen_at?: string
          platform: string
          token: string
          user_id: string
        }
        Update: {
          created_at?: string
          last_seen_at?: string
          platform?: string
          token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reminder_log: {
        Row: {
          kind: string
          sent_at: string
          subject: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          kind: string
          sent_at?: string
          subject: string
          user_id: string
        }
        Update: {
          kind?: string
          sent_at?: string
          subject?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reminder_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          match_id: string | null
          reason: string
          reporter_id: string | null
          status: string
          target_id: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          match_id?: string | null
          reason: string
          reporter_id?: string | null
          status?: string
          target_id: string
          target_type: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          match_id?: string | null
          reason?: string
          reporter_id?: string | null
          status?: string
          target_id?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      request_dismissals: {
        Row: {
          request_id: string
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          request_id: string
          worker_id: string
        }
        Update: {
          request_id?: string
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "request_dismissals_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "request_dismissals_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "worker_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      requests: {
        Row: {
          company_id: string
          cooperation: Database["public"]["Enums"]["cooperation_type"]
          created_at: string
          ends_at: string | null
          headcount: number
          id: string
          is_urgent: boolean
          location_id: string
          min_experience_months: number
          position_id: number
          rate: number
          starts_at: string
          status: Database["public"]["Enums"]["request_status"]
        }
        ComputedFields: never
        Insert: {
          company_id: string
          cooperation?: Database["public"]["Enums"]["cooperation_type"]
          created_at?: string
          ends_at?: string | null
          headcount?: number
          id?: string
          is_urgent?: boolean
          location_id: string
          min_experience_months?: number
          position_id: number
          rate: number
          starts_at: string
          status?: Database["public"]["Enums"]["request_status"]
        }
        Update: {
          company_id?: string
          cooperation?: Database["public"]["Enums"]["cooperation_type"]
          created_at?: string
          ends_at?: string | null
          headcount?: number
          id?: string
          is_urgent?: boolean
          location_id?: string
          min_experience_months?: number
          position_id?: number
          rate?: number
          starts_at?: string
          status?: Database["public"]["Enums"]["request_status"]
        }
        Relationships: [
          {
            foreignKeyName: "requests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_location_id_company_id_fkey"
            columns: ["location_id", "company_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id", "company_id"]
          },
          {
            foreignKeyName: "requests_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
        ]
      }
      worker_blocked_companies: {
        Row: {
          company_id: string
          created_at: string
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          worker_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "worker_blocked_companies_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "worker_blocked_companies_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "worker_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      worker_positions: {
        Row: {
          experience_months: number
          position_id: number
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          experience_months?: number
          position_id: number
          worker_id: string
        }
        Update: {
          experience_months?: number
          position_id?: number
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "worker_positions_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "positions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "worker_positions_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "worker_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      worker_profiles: {
        Row: {
          attributes: NonNullable<Json>
          availability_confirmed_at: string
          available_from: string | null
          avatar_path: string | null
          bio: string | null
          city: string
          city_id: number | null
          is_visible: boolean
          location: unknown
          max_distance_km: number
          rate_min: number | null
          status: Database["public"]["Enums"]["availability_status"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attributes?: NonNullable<Json>
          availability_confirmed_at?: string
          available_from?: string | null
          avatar_path?: string | null
          bio?: string | null
          city: string
          city_id?: number | null
          is_visible?: boolean
          location?: unknown
          max_distance_km?: number
          rate_min?: number | null
          status?: Database["public"]["Enums"]["availability_status"]
          user_id: string
        }
        Update: {
          attributes?: NonNullable<Json>
          availability_confirmed_at?: string
          available_from?: string | null
          avatar_path?: string | null
          bio?: string | null
          city?: string
          city_id?: number | null
          is_visible?: boolean
          location?: unknown
          max_distance_km?: number
          rate_min?: number | null
          status?: Database["public"]["Enums"]["availability_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "worker_profiles_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "worker_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      worker_weekly_availability: {
        Row: {
          weekday: number
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          weekday: number
          worker_id: string
        }
        Update: {
          weekday?: number
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "worker_weekly_availability_worker_id_fkey"
            columns: ["worker_id"]
            isOneToOne: false
            referencedRelation: "worker_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_legal: { Args: { p_legal_version: string }; Returns: undefined }
      apply_to_request: { Args: { p_request: string }; Returns: string }
      block_company: { Args: { p_match: string }; Returns: undefined }
      block_worker: { Args: { p_worker: string }; Returns: undefined }
      cancel_request: { Args: { p_request: string }; Returns: undefined }
      cancel_shift: {
        Args: { p_match: string; p_note?: string; p_reason: string }
        Returns: undefined
      }
      complete_onboarding: {
        Args: {
          p_legal_version: string
          p_role: Database["public"]["Enums"]["app_role"]
        }
        Returns: undefined
      }
      confirm_availability: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      create_request: {
        Args: {
          p_cooperation: Database["public"]["Enums"]["cooperation_type"]
          p_ends_at: string
          p_headcount: number
          p_min_experience_months: number
          p_position_id: number
          p_rate: number
          p_starts_at: string
        }
        Returns: string
      }
      dismiss_worker: {
        Args: { p_request: string; p_worker: string }
        Returns: undefined
      }
      get_match_contacts: { Args: { p_match: string }; Returns: Json }
      get_my_company: { Args: Record<PropertyKey, never>; Returns: Json }
      get_my_invitation: { Args: { p_match: string }; Returns: Json }
      get_my_request: { Args: { p_request: string }; Returns: Json }
      get_my_worker_profile: { Args: Record<PropertyKey, never>; Returns: Json }
      get_worker_avatars: { Args: { p_worker_ids: string[] }; Returns: Json }
      invite_worker: {
        Args: { p_request: string; p_worker: string }
        Returns: string
      }
      list_my_blocks: { Args: Record<PropertyKey, never>; Returns: Json }
      list_my_invitations: { Args: Record<PropertyKey, never>; Returns: Json }
      list_my_requests: { Args: Record<PropertyKey, never>; Returns: Json }
      list_my_shifts: { Args: { p_scope: string }; Returns: Json }
      list_request_contacts: { Args: { p_request: string }; Returns: Json }
      list_request_invitations: { Args: { p_request: string }; Returns: Json }
      list_upcoming_shifts: { Args: Record<PropertyKey, never>; Returns: Json }
      mark_request_filled: { Args: { p_request: string }; Returns: undefined }
      prepare_account_deletion: { Args: { p_user: string }; Returns: undefined }
      register_company: {
        Args: {
          p_address: string
          p_city_id: number
          p_location_name: string
          p_name: string
          p_phone: string
          p_tax_id: string
        }
        Returns: string
      }
      register_push_token: {
        Args: { p_platform: string; p_token: string }
        Returns: undefined
      }
      remove_avatar: { Args: Record<PropertyKey, never>; Returns: string }
      report_company: {
        Args: { p_details?: string; p_match: string; p_reason: string }
        Returns: undefined
      }
      report_worker: {
        Args: { p_details?: string; p_reason: string; p_worker: string }
        Returns: undefined
      }
      respond_match: {
        Args: { p_accept: boolean; p_match: string }
        Returns: undefined
      }
      save_worker_profile: {
        Args: {
          p_available_from: string
          p_bio: string
          p_city_id: number
          p_max_distance_km: number
          p_phone: string
          p_positions: Json
          p_rate_min: number
          p_status: Database["public"]["Enums"]["availability_status"]
          p_weekdays: number[]
        }
        Returns: undefined
      }
      search_workers: { Args: { p_request: string }; Returns: Json }
      set_avatar: { Args: { p_path: string }; Returns: string }
      set_language: { Args: { p_language: string }; Returns: undefined }
      set_push_enabled: { Args: { p_enabled: boolean }; Returns: undefined }
      unblock_company: { Args: { p_company: string }; Returns: undefined }
      unblock_worker: { Args: { p_worker: string }; Returns: undefined }
      unregister_push_token: { Args: { p_token: string }; Returns: undefined }
      update_my_company: {
        Args: {
          p_address: string
          p_city_id: number
          p_location_id: string
          p_location_name: string
          p_name: string
          p_phone: string
          p_tax_id: string
        }
        Returns: undefined
      }
      withdraw_invitation: { Args: { p_match: string }; Returns: undefined }
    }
    Enums: {
      app_role: "worker" | "employer"
      availability_status: "now" | "from_date" | "side_jobs" | "unavailable"
      cooperation_type: "single_shift" | "casual" | "permanent"
      match_side: "company" | "worker"
      match_status:
        | "pending"
        | "accepted"
        | "declined"
        | "withdrawn"
        | "expired"
        | "cancelled"
      member_role: "owner" | "manager"
      request_status: "open" | "filled" | "cancelled" | "expired"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["worker", "employer"],
      availability_status: ["now", "from_date", "side_jobs", "unavailable"],
      cooperation_type: ["single_shift", "casual", "permanent"],
      match_side: ["company", "worker"],
      match_status: [
        "pending",
        "accepted",
        "declined",
        "withdrawn",
        "expired",
        "cancelled",
      ],
      member_role: ["owner", "manager"],
      request_status: ["open", "filled", "cancelled", "expired"],
    },
  },
} as const
