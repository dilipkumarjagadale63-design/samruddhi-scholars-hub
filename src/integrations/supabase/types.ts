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
      admin_credentials: {
        Row: {
          admin_id: string
          iterations: number
          password_hash: string
          salt: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          iterations: number
          password_hash: string
          salt: string
        }
        Update: {
          admin_id?: string
          iterations?: number
          password_hash?: string
          salt?: string
        }
        Relationships: []
      }
      app_sessions: {
        Row: {
          created_at: string
          expires_at: string
          role: string
          student_id: string | null
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          role: string
          student_id?: string | null
          token_hash: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          role?: string
          student_id?: string | null
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_sessions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      attendance: {
        Row: {
          date: string
          present: boolean
          student_id: string
        }
        ComputedFields: never
        Insert: {
          date: string
          present: boolean
          student_id: string
        }
        Update: {
          date?: string
          present?: boolean
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_payments: {
        Row: {
          paid_at: string
          student_id: string
          tappa: number
        }
        ComputedFields: never
        Insert: {
          paid_at?: string
          student_id: string
          tappa: number
        }
        Update: {
          paid_at?: string
          student_id?: string
          tappa?: number
        }
        Relationships: [
          {
            foreignKeyName: "fee_payments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      fee_receipts: {
        Row: {
          amount: number
          balance_after: number
          cancelled_at: string | null
          created_at: string
          id: string
          mode: string
          paid_on: string
          receipt_no: number
          student_class: string
          student_id: string
          student_name: string
          tappa: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          balance_after: number
          cancelled_at?: string | null
          created_at?: string
          id?: string
          mode: string
          paid_on: string
          receipt_no?: number
          student_class: string
          student_id: string
          student_name: string
          tappa: number
        }
        Update: {
          amount?: number
          balance_after?: number
          cancelled_at?: string | null
          created_at?: string
          id?: string
          mode?: string
          paid_on?: string
          receipt_no?: number
          student_class?: string
          student_id?: string
          student_name?: string
          tappa?: number
        }
        Relationships: [
          {
            foreignKeyName: "fee_receipts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      login_attempts: {
        Row: {
          account: string | null
          created_at: string
          id: number
          ip: string
          kind: string
        }
        ComputedFields: never
        Insert: {
          account?: string | null
          created_at?: string
          id?: never
          ip: string
          kind: string
        }
        Update: {
          account?: string | null
          created_at?: string
          id?: never
          ip?: string
          kind?: string
        }
        Relationships: []
      }
      marks: {
        Row: {
          created_at: string
          id: string
          marks: number
          out_of: number
          student_id: string
          subject: string
          test_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          marks: number
          out_of?: number
          student_id: string
          subject: string
          test_name: string
        }
        Update: {
          created_at?: string
          id?: string
          marks?: number
          out_of?: number
          student_id?: string
          subject?: string
          test_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "marks_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      notices: {
        Row: {
          body: string
          created_at: string
          id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      password_otps: {
        Row: {
          attempts: number
          code: string
          created_at: string
          expires_at: string
          id: string
          student_id: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code: string
          created_at?: string
          expires_at: string
          id?: string
          student_id: string
          used_at?: string | null
        }
        Update: {
          attempts?: number
          code?: string
          created_at?: string
          expires_at?: string
          id?: string
          student_id?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "password_otps_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          active: boolean
          class: string
          created_at: string
          deleted_at: string | null
          id: string
          mobile: string
          name: string
          parent_mobile: string | null
          password_hash: string | null
          password_iterations: number | null
          password_salt: string | null
          photo: string | null
          serial_no: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          class?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          mobile: string
          name: string
          parent_mobile?: string | null
          password_hash?: string | null
          password_iterations?: number | null
          password_salt?: string | null
          photo?: string | null
          serial_no?: number
        }
        Update: {
          active?: boolean
          class?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          mobile?: string
          name?: string
          parent_mobile?: string | null
          password_hash?: string | null
          password_iterations?: number | null
          password_salt?: string | null
          photo?: string | null
          serial_no?: number
        }
        Relationships: []
      }
      videos: {
        Row: {
          created_at: string
          id: string
          path: string | null
          title: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          path?: string | null
          title: string
          url?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          path?: string | null
          title?: string
          url?: string | null
        }
        Relationships: []
      }
      whatsapp_messages: {
        Row: {
          body: string
          created_at: string
          delivered_at: string | null
          error: string | null
          failed_at: string | null
          id: string
          kind: string
          read_at: string | null
          ref_key: string
          sent_at: string | null
          status: string
          student_id: string | null
          student_name: string
          to_mobile: string
          wa_message_id: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          delivered_at?: string | null
          error?: string | null
          failed_at?: string | null
          id?: string
          kind: string
          read_at?: string | null
          ref_key: string
          sent_at?: string | null
          status?: string
          student_id?: string | null
          student_name?: string
          to_mobile: string
          wa_message_id?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          delivered_at?: string | null
          error?: string | null
          failed_at?: string | null
          id?: string
          kind?: string
          read_at?: string | null
          ref_key?: string
          sent_at?: string | null
          status?: string
          student_id?: string | null
          student_name?: string
          to_mobile?: string
          wa_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_messages_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_webhook_events: {
        Row: {
          attempts: number
          delivery_id: string
          event: string
          id: number
          last_tried_at: string | null
          payload: NonNullable<Json>
          processed_at: string | null
          processing_error: string | null
          received_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          delivery_id: string
          event: string
          id?: never
          last_tried_at?: string | null
          payload: NonNullable<Json>
          processed_at?: string | null
          processing_error?: string | null
          received_at?: string
        }
        Update: {
          attempts?: number
          delivery_id?: string
          event?: string
          id?: never
          last_tried_at?: string | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          processing_error?: string | null
          received_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      attendance_stats: {
        Row: {
          absent_days: number | null
          present_days: number | null
          student_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "attendance_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
