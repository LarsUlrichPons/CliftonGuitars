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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      cart_items: {
        Row: {
          created_at: string | null
          id: number
          product_id: number
          quantity: number | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: number
          product_id: number
          quantity?: number | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: number
          product_id?: number
          quantity?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["product_id"]
          },
        ]
      }
      conversation_log: {
        Row: {
          created_at: string | null
          id: number
          image_url: string | null
          is_read: boolean | null
          message_text: string
          sender_id: string
          sender_type: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: number
          image_url?: string | null
          is_read?: boolean | null
          message_text: string
          sender_id: string
          sender_type: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: number
          image_url?: string | null
          is_read?: boolean | null
          message_text?: string
          sender_id?: string
          sender_type?: string
          user_id?: string
        }
        Relationships: []
      }
      customers: {
        Row: {
          address: string | null
          avatar_url: string | null
          contact_num: string | null
          created_at: string | null
          email: string | null
          first_name: string | null
          last_name: string | null
          user_id: string
          username: string | null
        }
        Insert: {
          address?: string | null
          avatar_url?: string | null
          contact_num?: string | null
          created_at?: string | null
          email?: string | null
          first_name?: string | null
          last_name?: string | null
          user_id: string
          username?: string | null
        }
        Update: {
          address?: string | null
          avatar_url?: string | null
          contact_num?: string | null
          created_at?: string | null
          email?: string | null
          first_name?: string | null
          last_name?: string | null
          user_id?: string
          username?: string | null
        }
        Relationships: []
      }
      employees: {
        Row: {
          created_at: string | null
          email: string | null
          employee_id: string
          last_action_date: string | null
          role: string | null
          status: Database["public"]["Enums"]["employee_status"] | null
          username: string | null
        }
        Insert: {
          created_at?: string | null
          email?: string | null
          employee_id: string
          last_action_date?: string | null
          role?: string | null
          status?: Database["public"]["Enums"]["employee_status"] | null
          username?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string | null
          employee_id?: string
          last_action_date?: string | null
          role?: string | null
          status?: Database["public"]["Enums"]["employee_status"] | null
          username?: string | null
        }
        Relationships: []
      }
      inventory: {
        Row: {
          inventory_id: number
          last_update: string | null
          product_id: number
          stock_quantity: number | null
        }
        Insert: {
          inventory_id?: number
          last_update?: string | null
          product_id: number
          stock_quantity?: number | null
        }
        Update: {
          inventory_id?: number
          last_update?: string | null
          product_id?: number
          stock_quantity?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["product_id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string | null
          id: number
          is_read: boolean | null
          message: string
          title: string
          type: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: number
          is_read?: boolean | null
          message: string
          title: string
          type?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: number
          is_read?: boolean | null
          message?: string
          title?: string
          type?: string | null
          user_id?: string
        }
        Relationships: []
      }
      order_items: {
        Row: {
          id: number
          is_rated: boolean | null
          order_id: number
          price_at_purchase: number
          product_id: number | null
          quantity: number
        }
        Insert: {
          id?: number
          is_rated?: boolean | null
          order_id: number
          price_at_purchase: number
          product_id?: number | null
          quantity: number
        }
        Update: {
          id?: number
          is_rated?: boolean | null
          order_id?: number
          price_at_purchase?: number
          product_id?: number | null
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["product_id"]
          },
        ]
      }
      orders: {
        Row: {
          cancellation_proof_url: string | null
          cancellation_reason: string | null
          cancellation_status: string | null
          created_at: string | null
          id: number
          payment_method: string
          payment_phone_no: string | null
          payment_proof_url: string | null
          payment_ref_no: string | null
          shipping_address: string
          status: Database["public"]["Enums"]["order_status_type"] | null
          total_amount: number
          updated_at: string | null
          user_id: string
        }
        Insert: {
          cancellation_proof_url?: string | null
          cancellation_reason?: string | null
          cancellation_status?: string | null
          created_at?: string | null
          id?: number
          payment_method: string
          payment_phone_no?: string | null
          payment_proof_url?: string | null
          payment_ref_no?: string | null
          shipping_address: string
          status?: Database["public"]["Enums"]["order_status_type"] | null
          total_amount: number
          updated_at?: string | null
          user_id: string
        }
        Update: {
          cancellation_proof_url?: string | null
          cancellation_reason?: string | null
          cancellation_status?: string | null
          created_at?: string | null
          id?: number
          payment_method?: string
          payment_phone_no?: string | null
          payment_proof_url?: string | null
          payment_ref_no?: string | null
          shipping_address?: string
          status?: Database["public"]["Enums"]["order_status_type"] | null
          total_amount?: number
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_orders_customers"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["user_id"]
          },
        ]
      }
      product_ratings: {
        Row: {
          created_at: string | null
          id: number
          order_id: number
          product_id: number
          rating: number
          review: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: number
          order_id: number
          product_id: number
          rating: number
          review?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: number
          order_id?: number
          product_id?: number
          rating?: number
          review?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_ratings_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_ratings_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["product_id"]
          },
        ]
      }
      products: {
        Row: {
          average_rating: number | null
          category: string | null
          date_added: string | null
          description: string | null
          discount_percent: number | null
          discount_end_date: string | null 
          image_url: string | null
          is_active: boolean | null
          price: number
          product_id: number
          product_name: string
          total_ratings: number | null
        }
        Insert: {
          average_rating?: number | null
          category?: string | null
          date_added?: string | null
          description?: string | null
          discount_percent?: number | null
          discount_end_date?: string | null
          image_url?: string | null
          is_active?: boolean | null
          price: number
          product_id?: number
          product_name: string
          total_ratings?: number | null
        }
        Update: {
          average_rating?: number | null
          category?: string | null
          date_added?: string | null
          description?: string | null
          discount_percent?: number | null
          discount_end_date?: string | null
          image_url?: string | null
          is_active?: boolean | null
          price?: number
          product_id?: number
          product_name?: string
          total_ratings?: number | null
        }
        Relationships: []
      }
      refunds: {
        Row: {
          id: number
          order_id: number
          processed_by_employee_id: string | null
          refund_amount: number
          refund_date: string | null
          refund_proof_url: string | null
          refund_reason: string | null
        }
        Insert: {
          id?: number
          order_id: number
          processed_by_employee_id?: string | null
          refund_amount: number
          refund_date?: string | null
          refund_proof_url?: string | null
          refund_reason?: string | null
        }
        Update: {
          id?: number
          order_id?: number
          processed_by_employee_id?: string | null
          refund_amount?: number
          refund_date?: string | null
          refund_proof_url?: string | null
          refund_reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "refunds_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          employee_id: string
          file_path: string
          generated_date: string | null
          id: number
          report_type: string
        }
        Insert: {
          employee_id: string
          file_path: string
          generated_date?: string | null
          id?: number
          report_type: string
        }
        Update: {
          employee_id?: string
          file_path?: string
          generated_date?: string | null
          id?: number
          report_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "employees"
            referencedColumns: ["employee_id"]
          },
        ]
      }
      shipments: {
        Row: {
          actual_delivery_date: string | null
          carrier: string | null
          created_at: string | null
          estimated_delivery_date: string | null
          id: number
          order_id: number
          status: Database["public"]["Enums"]["shipment_status_type"] | null
          tracking_number: string | null
        }
        Insert: {
          actual_delivery_date?: string | null
          carrier?: string | null
          created_at?: string | null
          estimated_delivery_date?: string | null
          id?: number
          order_id: number
          status?: Database["public"]["Enums"]["shipment_status_type"] | null
          tracking_number?: string | null
        }
        Update: {
          actual_delivery_date?: string | null
          carrier?: string | null
          created_at?: string | null
          estimated_delivery_date?: string | null
          id?: number
          order_id?: number
          status?: Database["public"]["Enums"]["shipment_status_type"] | null
          tracking_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shipments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      wishlist: {
        Row: {
          date_added: string | null
          id: number
          priority: number | null
          product_id: number
          user_id: string
        }
        Insert: {
          date_added?: string | null
          id?: number
          priority?: number | null
          product_id: number
          user_id: string
        }
        Update: {
          date_added?: string | null
          id?: number
          priority?: number | null
          product_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wishlist_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["product_id"]
          },
        ]
      }
    }
    Views: {
      admin_chat_list: {
        Row: {
          avatar_url: string | null
          first_name: string | null
          last_message: string | null
          last_message_at: string | null
          last_name: string | null
          user_id: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      decrease_stock: {
        Args: { product_id_input: number; quantity_input: number }
        Returns: undefined
      }
    }
    Enums: {
      employee_status: "Active" | "Suspended" | "Inactive"
      order_status_type:
        | "To Pay"
        | "To Ship"
        | "To Receive"
        | "Completed"
        | "Return/Refunded"
        | "Cancelled"
      shipment_status_type:
        | "Pending"
        | "In Transit"
        | "Out for Delivery"
        | "Delivered"
        | "Failed Attempt"
        | "Returned"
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
      employee_status: ["Active", "Suspended", "Inactive"],
      order_status_type: [
        "To Pay",
        "To Ship",
        "To Receive",
        "Completed",
        "Return/Refunded",
        "Cancelled",
      ],
      shipment_status_type: [
        "Pending",
        "In Transit",
        "Out for Delivery",
        "Delivered",
        "Failed Attempt",
        "Returned",
      ],
    },
  },
} as const
