export interface SupabaseDatabase {
  public: {
    Tables: {
      mdb_users: {
        Row: {
          id: string;
          auth_user_id: string | null;
          name: string;
          email: string;
          provider: string;
          ai_name: string;
          memory: string[];
          created_at: string;
          last_seen_at: string;
        };
        Insert: {
          id: string;
          auth_user_id?: string | null;
          name: string;
          email: string;
          provider: string;
          ai_name: string;
          memory?: string[];
          created_at: string;
          last_seen_at: string;
        };
        Update: Partial<SupabaseDatabase["public"]["Tables"]["mdb_users"]["Insert"]>;
        Relationships: [];
      };
      mdb_sessions: {
        Row: {
          id: string;
          user_id: string;
          created_at: string;
          expires_at: string;
        };
        Insert: {
          id: string;
          user_id: string;
          created_at: string;
          expires_at: string;
        };
        Update: Partial<SupabaseDatabase["public"]["Tables"]["mdb_sessions"]["Insert"]>;
        Relationships: [];
      };
      mdb_chats: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          category: string;
          mode: string;
          created_at: string;
          updated_at: string;
          share_id: string | null;
          detected_mood: string | null;
          messages: unknown[];
        };
        Insert: {
          id: string;
          user_id: string;
          title: string;
          category: string;
          mode: string;
          created_at: string;
          updated_at: string;
          share_id?: string | null;
          detected_mood?: string | null;
          messages?: unknown[];
        };
        Update: Partial<SupabaseDatabase["public"]["Tables"]["mdb_chats"]["Insert"]>;
        Relationships: [];
      };
      mdb_shares: {
        Row: {
          id: string;
          chat_id: string;
          owner_name: string;
          title: string;
          created_at: string;
          updated_at: string;
          messages: unknown[];
        };
        Insert: {
          id: string;
          chat_id: string;
          owner_name: string;
          title: string;
          created_at: string;
          updated_at: string;
          messages?: unknown[];
        };
        Update: Partial<SupabaseDatabase["public"]["Tables"]["mdb_shares"]["Insert"]>;
        Relationships: [];
      };
      mdb_otp_records: {
        Row: {
          id: string;
          email: string;
          code: string;
          purpose: string;
          name: string | null;
          created_at: string;
          expires_at: string;
        };
        Insert: {
          id: string;
          email: string;
          code: string;
          purpose: string;
          name?: string | null;
          created_at: string;
          expires_at: string;
        };
        Update: Partial<SupabaseDatabase["public"]["Tables"]["mdb_otp_records"]["Insert"]>;
        Relationships: [];
      };
      mdb_auth_limits: {
        Row: {
          id: string;
          email: string;
          scope: string;
          attempts: number;
          window_started_at: string;
          last_attempt_at: string;
          blocked_until: string | null;
        };
        Insert: {
          id: string;
          email: string;
          scope: string;
          attempts: number;
          window_started_at: string;
          last_attempt_at: string;
          blocked_until?: string | null;
        };
        Update: Partial<SupabaseDatabase["public"]["Tables"]["mdb_auth_limits"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
