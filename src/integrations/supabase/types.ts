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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      material_categories: {
        Row: {
          created_at: string
          id: string
          name: string
          slot: number
          sport_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          slot: number
          sport_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          slot?: number
          sport_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "material_categories_sport_id_fkey"
            columns: ["sport_id"]
            isOneToOne: false
            referencedRelation: "sports"
            referencedColumns: ["id"]
          },
        ]
      }
      material_items: {
        Row: {
          category_id: string
          created_at: string
          id: string
          kind: string | null
          last_service_at: string | null
          name: string
          photo_url: string | null
          service_interval_h: number | null
          size: number | null
          user_id: string
        }
        Insert: {
          category_id: string
          created_at?: string
          id?: string
          kind?: string | null
          last_service_at?: string | null
          name: string
          photo_url?: string | null
          service_interval_h?: number | null
          size?: number | null
          user_id: string
        }
        Update: {
          category_id?: string
          created_at?: string
          id?: string
          kind?: string | null
          last_service_at?: string | null
          name?: string
          photo_url?: string | null
          service_interval_h?: number | null
          size?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "material_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "material_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          callmebot_apikey: string | null
          created_at: string
          date_format: string
          display_name: string | null
          email: string | null
          email_notif_address: string | null
          email_notif_enabled: boolean
          email_notif_lat: number | null
          email_notif_location: string | null
          email_notif_lon: number | null
          email_notif_min_wind: number
          email_notif_range_from: string
          email_notif_dirs: number[] | null
          email_notif_range_to: string
          email_notif_time1: string
          email_notif_time2: string | null
          email_notif_tz: string | null
          id: string
          updated_at: string
          user_id: string
          weight_kg: number | null
          whatsapp_alert_enabled: boolean
          whatsapp_alert_lat: number | null
          whatsapp_alert_location: string | null
          whatsapp_alert_lon: number | null
          whatsapp_alert_range_from: string | null
          whatsapp_alert_range_to: string | null
          whatsapp_alert_time1: string | null
          whatsapp_alert_time2: string | null
          whatsapp_alert_dirs: number[] | null
          whatsapp_alert_tz: string | null
          whatsapp_number: string | null
          wind_units: string
        }
        Insert: {
          callmebot_apikey?: string | null
          created_at?: string
          date_format?: string
          display_name?: string | null
          email?: string | null
          email_notif_address?: string | null
          email_notif_enabled?: boolean
          email_notif_lat?: number | null
          email_notif_location?: string | null
          email_notif_lon?: number | null
          email_notif_min_wind?: number
          email_notif_range_from?: string
          email_notif_dirs?: number[] | null
          email_notif_range_to?: string
          email_notif_time1?: string
          email_notif_time2?: string | null
          email_notif_tz?: string | null
          id?: string
          updated_at?: string
          user_id: string
          weight_kg?: number | null
          whatsapp_alert_enabled?: boolean
          whatsapp_alert_lat?: number | null
          whatsapp_alert_location?: string | null
          whatsapp_alert_lon?: number | null
          whatsapp_alert_range_from?: string | null
          whatsapp_alert_range_to?: string | null
          whatsapp_alert_time1?: string | null
          whatsapp_alert_time2?: string | null
          whatsapp_alert_dirs?: number[] | null
          whatsapp_alert_tz?: string | null
          whatsapp_number?: string | null
          wind_units?: string
        }
        Update: {
          callmebot_apikey?: string | null
          created_at?: string
          date_format?: string
          display_name?: string | null
          email?: string | null
          email_notif_address?: string | null
          email_notif_enabled?: boolean
          email_notif_lat?: number | null
          email_notif_location?: string | null
          email_notif_lon?: number | null
          email_notif_min_wind?: number
          email_notif_range_from?: string
          email_notif_dirs?: number[] | null
          email_notif_range_to?: string
          email_notif_time1?: string
          email_notif_time2?: string | null
          email_notif_tz?: string | null
          id?: string
          updated_at?: string
          user_id?: string
          weight_kg?: number | null
          whatsapp_alert_enabled?: boolean
          whatsapp_alert_lat?: number | null
          whatsapp_alert_location?: string | null
          whatsapp_alert_lon?: number | null
          whatsapp_alert_range_from?: string | null
          whatsapp_alert_range_to?: string | null
          whatsapp_alert_time1?: string | null
          whatsapp_alert_time2?: string | null
          whatsapp_alert_dirs?: number[] | null
          whatsapp_alert_tz?: string | null
          whatsapp_number?: string | null
          wind_units?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      training_sessions: {
        Row: {
          created_at: string
          end_time: string
          id: string
          location_lat: number | null
          location_lon: number | null
          location_name: string | null
          materials: Json
          notes: string | null
          session_date: string
          sport_name: string | null
          start_time: string
          tracking_url: string | null
          updated_at: string
          user_id: string
          weather_snapshot: Json | null
        }
        Insert: {
          created_at?: string
          end_time: string
          id?: string
          location_lat?: number | null
          location_lon?: number | null
          location_name?: string | null
          materials?: Json
          notes?: string | null
          session_date: string
          sport_name?: string | null
          start_time: string
          tracking_url?: string | null
          updated_at?: string
          user_id: string
          weather_snapshot?: Json | null
        }
        Update: {
          created_at?: string
          end_time?: string
          id?: string
          location_lat?: number | null
          location_lon?: number | null
          location_name?: string | null
          materials?: Json
          notes?: string | null
          session_date?: string
          sport_name?: string | null
          start_time?: string
          tracking_url?: string | null
          updated_at?: string
          user_id?: string
          weather_snapshot?: Json | null
        }
        Relationships: []
      }
      sports: {
        Row: {
          created_at: string
          id: string
          name: string
          sort_order: number
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          sort_order?: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
          user_id?: string
        }
        Relationships: []
      }
      station_readings: {
        Row: {
          humidity: number | null
          id: number
          pressure_hpa: number | null
          rain_rate_mm: number | null
          raw: Json | null
          recorded_at: string
          station_id: string
          temp_c: number | null
          uv_index: number | null
          wind_dir_deg: number | null
          wind_gust_kn: number | null
          wind_speed_kn: number | null
        }
        Insert: {
          humidity?: number | null
          id?: never
          pressure_hpa?: number | null
          rain_rate_mm?: number | null
          raw?: Json | null
          recorded_at: string
          station_id: string
          temp_c?: number | null
          uv_index?: number | null
          wind_dir_deg?: number | null
          wind_gust_kn?: number | null
          wind_speed_kn?: number | null
        }
        Update: {
          humidity?: number | null
          id?: never
          pressure_hpa?: number | null
          rain_rate_mm?: number | null
          raw?: Json | null
          recorded_at?: string
          station_id?: string
          temp_c?: number | null
          uv_index?: number | null
          wind_dir_deg?: number | null
          wind_gust_kn?: number | null
          wind_speed_kn?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "station_readings_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "stations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "station_readings_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "stations_public"
            referencedColumns: ["id"]
          },
        ]
      }
      stations: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          is_featured: boolean
          lat: number
          lon: number
          mac: string
          name: string
          radius_km: number
          sea_bearing: number
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_featured?: boolean
          lat: number
          lon: number
          mac: string
          name: string
          radius_km?: number
          sea_bearing?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          is_featured?: boolean
          lat?: number
          lon?: number
          mac?: string
          name?: string
          radius_km?: number
          sea_bearing?: number
        }
        Relationships: []
      }
      user_favorites: {
        Row: {
          added_at: string
          id: string
          lat: number
          lon: number
          name: string
          user_id: string
        }
        Insert: {
          added_at?: string
          id?: string
          lat: number
          lon: number
          name: string
          user_id: string
        }
        Update: {
          added_at?: string
          id?: string
          lat?: number
          lon?: number
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      stations_public: {
        Row: {
          id: string | null
          is_active: boolean | null
          is_featured: boolean | null
          lat: number | null
          lon: number | null
          name: string | null
          radius_km: number | null
          sea_bearing: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      delete_own_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      station_hours: {
        Args: { p_station: string; p_from: string; p_to: string }
        Returns: {
          bucket: string
          avg_wind_kn: number | null
          max_gust_kn: number | null
          avg_temp_c: number | null
          dir_deg: number | null
        }[]
      }
      station_wind_rose: {
        Args: { p_station: string; p_days?: number }
        Returns: { dir_bin: number; speed_class: number; samples: number }[]
      }
      station_daily_summary: {
        Args: { p_station: string; p_days?: number; p_min_kn?: number }
        Returns: {
          day: string
          avg_wind_kn: number | null
          max_wind_kn: number | null
          max_gust_kn: number | null
          minutes_windy: number
          readings: number
        }[]
      }
      station_day_series: {
        Args: { p_station: string; p_from: string; p_to: string }
        Returns: {
          bucket: string
          avg_wind_kn: number | null
          max_gust_kn: number | null
        }[]
      }
      station_day_stats: {
        Args: { p_station: string; p_since: string }
        Returns: {
          max_wind_kn: number | null
          max_wind_at: string | null
          max_gust_kn: number | null
          max_gust_at: string | null
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["admin", "user"],
    },
  },
} as const
