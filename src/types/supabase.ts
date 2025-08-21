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
    PostgrestVersion: "13.0.4"
  }
  public: {
    Tables: {
      content_blocks: {
        Row: {
          content: Json
          created_at: string | null
          created_by: string
          id: string
          last_edited_by: string | null
          order_index: number
          parent_id: string | null
          properties: Json | null
          type: Database["public"]["Enums"]["block_type"]
          updated_at: string | null
          workspace_id: string
        }
        Insert: {
          content?: Json
          created_at?: string | null
          created_by: string
          id?: string
          last_edited_by?: string | null
          order_index?: number
          parent_id?: string | null
          properties?: Json | null
          type: Database["public"]["Enums"]["block_type"]
          updated_at?: string | null
          workspace_id: string
        }
        Update: {
          content?: Json
          created_at?: string | null
          created_by?: string
          id?: string
          last_edited_by?: string | null
          order_index?: number
          parent_id?: string | null
          properties?: Json | null
          type?: Database["public"]["Enums"]["block_type"]
          updated_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_blocks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_blocks_last_edited_by_fkey"
            columns: ["last_edited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_blocks_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "content_blocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_blocks_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      content_comments: {
        Row: {
          block_id: string
          content: string
          content_formatted: Json | null
          created_at: string | null
          id: string
          is_resolved: boolean | null
          parent_comment_id: string | null
          resolved_at: string | null
          resolved_by: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          block_id: string
          content: string
          content_formatted?: Json | null
          created_at?: string | null
          id?: string
          is_resolved?: boolean | null
          parent_comment_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          block_id?: string
          content?: string
          content_formatted?: Json | null
          created_at?: string | null
          id?: string
          is_resolved?: boolean | null
          parent_comment_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_comments_block_id_fkey"
            columns: ["block_id"]
            isOneToOne: false
            referencedRelation: "content_blocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_comments_parent_comment_id_fkey"
            columns: ["parent_comment_id"]
            isOneToOne: false
            referencedRelation: "content_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_comments_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      message_reactions: {
        Row: {
          created_at: string | null
          emoji: string
          id: string
          message_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          emoji: string
          id?: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          emoji?: string
          id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "workspace_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "message_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          data: Json | null
          id: string
          is_read: boolean | null
          message: string
          title: string
          type: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          data?: Json | null
          id?: string
          is_read?: boolean | null
          message: string
          title: string
          type?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          data?: Json | null
          id?: string
          is_read?: boolean | null
          message?: string
          title?: string
          type?: string | null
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
      profiles: {
        Row: {
          admin_role: Database["public"]["Enums"]["admin_role"] | null
          avatar_url: string | null
          created_at: string | null
          email: string
          email_verified_at: string | null
          first_name: string
          id: string
          last_login_at: string | null
          last_name: string
          level: number | null
          preferences: Json | null
          profile: Json | null
          role: Database["public"]["Enums"]["user_role"] | null
          status: Database["public"]["Enums"]["user_status"] | null
          updated_at: string | null
          xp: number | null
        }
        Insert: {
          admin_role?: Database["public"]["Enums"]["admin_role"] | null
          avatar_url?: string | null
          created_at?: string | null
          email: string
          email_verified_at?: string | null
          first_name: string
          id: string
          last_login_at?: string | null
          last_name: string
          level?: number | null
          preferences?: Json | null
          profile?: Json | null
          role?: Database["public"]["Enums"]["user_role"] | null
          status?: Database["public"]["Enums"]["user_status"] | null
          updated_at?: string | null
          xp?: number | null
        }
        Update: {
          admin_role?: Database["public"]["Enums"]["admin_role"] | null
          avatar_url?: string | null
          created_at?: string | null
          email?: string
          email_verified_at?: string | null
          first_name?: string
          id?: string
          last_login_at?: string | null
          last_name?: string
          level?: number | null
          preferences?: Json | null
          profile?: Json | null
          role?: Database["public"]["Enums"]["user_role"] | null
          status?: Database["public"]["Enums"]["user_status"] | null
          updated_at?: string | null
          xp?: number | null
        }
        Relationships: []
      }
      works: {
        Row: {
          assignee_id: string | null
          completed_at: string | null
          created_at: string | null
          description: string | null
          description_markdown: string | null
          due_date: string | null
          id: string
          priority: Database["public"]["Enums"]["work_priority"] | null
          reporter_id: string
          start_date: string | null
          status: Database["public"]["Enums"]["work_status"] | null
          tags: string[] | null
          title: string
          type: Database["public"]["Enums"]["work_type"] | null
          updated_at: string | null
          workspace_id: string | null
        }
        Insert: {
          assignee_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          description?: string | null
          description_markdown?: string | null
          due_date?: string | null
          id?: string
          priority?: Database["public"]["Enums"]["work_priority"] | null
          reporter_id: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["work_status"] | null
          tags?: string[] | null
          title: string
          type?: Database["public"]["Enums"]["work_type"] | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Update: {
          assignee_id?: string | null
          completed_at?: string | null
          created_at?: string | null
          description?: string | null
          description_markdown?: string | null
          due_date?: string | null
          id?: string
          priority?: Database["public"]["Enums"]["work_priority"] | null
          reporter_id?: string
          start_date?: string | null
          status?: Database["public"]["Enums"]["work_status"] | null
          tags?: string[] | null
          title?: string
          type?: Database["public"]["Enums"]["work_type"] | null
          updated_at?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "works_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "works_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "works_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_members: {
        Row: {
          id: string
          joined_at: string | null
          permissions: string[] | null
          role: string | null
          user_id: string
          workspace_id: string
        }
        Insert: {
          id?: string
          joined_at?: string | null
          permissions?: string[] | null
          role?: string | null
          user_id: string
          workspace_id: string
        }
        Update: {
          id?: string
          joined_at?: string | null
          permissions?: string[] | null
          role?: string | null
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_messages: {
        Row: {
          attachments: Json | null
          content: string
          created_at: string | null
          id: string
          metadata: Json | null
          reply_to: string | null
          type: Database["public"]["Enums"]["message_type"] | null
          updated_at: string | null
          user_id: string
          workspace_id: string
        }
        Insert: {
          attachments?: Json | null
          content: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          reply_to?: string | null
          type?: Database["public"]["Enums"]["message_type"] | null
          updated_at?: string | null
          user_id: string
          workspace_id: string
        }
        Update: {
          attachments?: Json | null
          content?: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          reply_to?: string | null
          type?: Database["public"]["Enums"]["message_type"] | null
          updated_at?: string | null
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_messages_reply_to_fkey"
            columns: ["reply_to"]
            isOneToOne: false
            referencedRelation: "workspace_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_messages_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          budget: number | null
          color: string | null
          created_at: string | null
          currency: string | null
          description: string | null
          end_date: string | null
          icon: string | null
          id: string
          is_archived: boolean | null
          is_template: boolean | null
          owner_id: string
          priority: Database["public"]["Enums"]["workspace_priority"] | null
          progress: number | null
          settings: Json | null
          start_date: string | null
          status: Database["public"]["Enums"]["workspace_status"] | null
          tags: string[] | null
          template_id: string | null
          title: string
          type: Database["public"]["Enums"]["workspace_type"] | null
          updated_at: string | null
          visibility: Database["public"]["Enums"]["workspace_visibility"] | null
        }
        Insert: {
          budget?: number | null
          color?: string | null
          created_at?: string | null
          currency?: string | null
          description?: string | null
          end_date?: string | null
          icon?: string | null
          id?: string
          is_archived?: boolean | null
          is_template?: boolean | null
          owner_id: string
          priority?: Database["public"]["Enums"]["workspace_priority"] | null
          progress?: number | null
          settings?: Json | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["workspace_status"] | null
          tags?: string[] | null
          template_id?: string | null
          title: string
          type?: Database["public"]["Enums"]["workspace_type"] | null
          updated_at?: string | null
          visibility?:
            | Database["public"]["Enums"]["workspace_visibility"]
            | null
        }
        Update: {
          budget?: number | null
          color?: string | null
          created_at?: string | null
          currency?: string | null
          description?: string | null
          end_date?: string | null
          icon?: string | null
          id?: string
          is_archived?: boolean | null
          is_template?: boolean | null
          owner_id?: string
          priority?: Database["public"]["Enums"]["workspace_priority"] | null
          progress?: number | null
          settings?: Json | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["workspace_status"] | null
          tags?: string[] | null
          template_id?: string | null
          title?: string
          type?: Database["public"]["Enums"]["workspace_type"] | null
          updated_at?: string | null
          visibility?:
            | Database["public"]["Enums"]["workspace_visibility"]
            | null
        }
        Relationships: [
          {
            foreignKeyName: "workspaces_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_message_reaction_summary: {
        Args: { message_uuid: string }
        Returns: Json
      }
      get_task_stats: {
        Args: { user_uuid: string }
        Returns: Json
      }
      get_workspace_block_count: {
        Args: { workspace_uuid: string }
        Returns: number
      }
      is_project_member: {
        Args: { project_uuid: string; user_uuid: string }
        Returns: boolean
      }
      is_project_owner: {
        Args: { project_uuid: string; user_uuid: string }
        Returns: boolean
      }
    }
    Enums: {
      admin_role: "super_admin" | "admin" | "moderator" | "support"
      block_type:
        | "paragraph"
        | "heading1"
        | "heading2"
        | "heading3"
        | "bulleted_list"
        | "numbered_list"
        | "todo"
        | "toggle"
        | "quote"
        | "code"
        | "callout"
        | "divider"
        | "image"
        | "file"
        | "table"
        | "table_row"
      message_type: "text" | "file" | "system"
      user_role: "admin" | "manager" | "member"
      user_status: "active" | "inactive" | "pending_verification" | "suspended"
      work_priority: "low" | "medium" | "high" | "urgent"
      work_status: "todo" | "in-progress" | "completed" | "on-hold"
      work_type: "work" | "bug" | "feature" | "improvement" | "epic"
      workspace_priority: "low" | "medium" | "high" | "urgent"
      workspace_status:
        | "planning"
        | "in-progress"
        | "on-hold"
        | "completed"
        | "cancelled"
        | "archived"
      workspace_type: "project" | "chat" | "document" | "knowledge_base"
      workspace_visibility: "public" | "team" | "private"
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
      admin_role: ["super_admin", "admin", "moderator", "support"],
      block_type: [
        "paragraph",
        "heading1",
        "heading2",
        "heading3",
        "bulleted_list",
        "numbered_list",
        "todo",
        "toggle",
        "quote",
        "code",
        "callout",
        "divider",
        "image",
        "file",
        "table",
        "table_row",
      ],
      message_type: ["text", "file", "system"],
      user_role: ["admin", "manager", "member"],
      user_status: ["active", "inactive", "pending_verification", "suspended"],
      work_priority: ["low", "medium", "high", "urgent"],
      work_status: ["todo", "in-progress", "completed", "on-hold"],
      work_type: ["work", "bug", "feature", "improvement", "epic"],
      workspace_priority: ["low", "medium", "high", "urgent"],
      workspace_status: [
        "planning",
        "in-progress",
        "on-hold",
        "completed",
        "cancelled",
        "archived",
      ],
      workspace_type: ["project", "chat", "document", "knowledge_base"],
      workspace_visibility: ["public", "team", "private"],
    },
  },
} as const