export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: { id: string; display_name: string | null; role: "user" | "admin"; created_at: string };
        Insert: { id: string; display_name?: string | null; role?: "user" | "admin"; created_at?: string };
        Update: { display_name?: string | null };
        Relationships: [];
      };
      projects: {
        Row: { id: string; owner_id: string; title: string; category: string; description: string; image_path: string | null; gallery_paths: string[]; thumbnail_path: string | null; video_path: string | null; video_url: string | null; published: boolean; created_at: string; updated_at: string };
        Insert: { id?: string; owner_id: string; title: string; category?: string; description?: string; image_path?: string | null; gallery_paths?: string[]; thumbnail_path?: string | null; video_path?: string | null; video_url?: string | null; published?: boolean; created_at?: string; updated_at?: string };
        Update: { title?: string; category?: string; description?: string; image_path?: string | null; gallery_paths?: string[]; thumbnail_path?: string | null; video_path?: string | null; video_url?: string | null; published?: boolean; updated_at?: string };
        Relationships: [{ foreignKeyName: "projects_owner_id_fkey"; columns: ["owner_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] }];
      };
      project_media_assets: {
        Row: { id: string; project_id: string; owner_id: string; storage_path: string; media_type: string; title: string; alt_text: string; sort_order: number; width: number | null; height: number | null; is_cover: boolean; duration_seconds: number | null; mime_type: string | null; file_size: number | null; poster_path: string | null; created_at: string; updated_at: string };
        Insert: { id?: string; project_id: string; owner_id: string; storage_path: string; media_type?: string; title?: string; alt_text?: string; sort_order?: number; width?: number | null; height?: number | null; is_cover?: boolean; duration_seconds?: number | null; mime_type?: string | null; file_size?: number | null; poster_path?: string | null; created_at?: string; updated_at?: string };
        Update: { project_id?: string; owner_id?: string; storage_path?: string; media_type?: string; title?: string; alt_text?: string; sort_order?: number; width?: number | null; height?: number | null; is_cover?: boolean; duration_seconds?: number | null; mime_type?: string | null; file_size?: number | null; poster_path?: string | null; updated_at?: string };
        Relationships: [];
      };
      site_settings: {
        Row: { id: number; company_name: string; about: string; service_areas: string; phone: string; whatsapp_url: string; page_content: Json; updated_at: string };
        Insert: { id?: number; company_name?: string; about?: string; service_areas?: string; phone?: string; whatsapp_url?: string; page_content?: Json; updated_at?: string };
        Update: { company_name?: string; about?: string; service_areas?: string; phone?: string; whatsapp_url?: string; page_content?: Json; updated_at?: string };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: { is_admin: { Args: Record<string, never>; Returns: boolean }; set_project_media_cover: { Args: { p_asset_id: string }; Returns: undefined }; gh_visitor_heartbeat: { Args: { p_visitor_id: string }; Returns: undefined }; gh_active_visitors: { Args: Record<string, never>; Returns: number }; gh_total_visitors: { Args: Record<string, never>; Returns: number } };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
