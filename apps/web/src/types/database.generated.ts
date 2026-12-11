export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.5';
  };
  public: {
    Tables: {
      platform_demo_settings: {
        Row: {
          singleton: boolean;
          sender_company_id: string | null;
          messages_enabled: boolean;
          updated_at: string;
        };
        Insert: {
          singleton?: boolean;
          sender_company_id?: string | null;
          messages_enabled?: boolean;
          updated_at?: string;
        };
        Update: {
          singleton?: boolean;
          sender_company_id?: string | null;
          messages_enabled?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };

      app_audit_events: {
        Row: {
          actor_id: string | null;
          company_id: string | null;
          correlation_id: string;
          created_at: string;
          entity_id: string | null;
          entity_type: string | null;
          event_type: string;
          id: number;
          metadata: Json;
          outcome: string;
        };
        Insert: {
          actor_id?: string | null;
          company_id?: string | null;
          correlation_id: string;
          created_at?: string;
          entity_id?: string | null;
          entity_type?: string | null;
          event_type: string;
          id?: never;
          metadata?: Json;
          outcome?: string;
        };
        Update: {
          actor_id?: string | null;
          company_id?: string | null;
          correlation_id?: string;
          created_at?: string;
          entity_id?: string | null;
          entity_type?: string | null;
          event_type?: string;
          id?: never;
          metadata?: Json;
          outcome?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'app_audit_events_actor_id_fkey';
            columns: ['actor_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'app_audit_events_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      companies: {
        Row: {
          created_at: string;
          id: string;
          is_demo: boolean | null;
          name: string;
          plan_type: string | null;
          settings: Json | null;
          status: string;
          subscription_end_at: string | null;
          subscription_start_at: string | null;
        };
        Insert: {
          created_at?: string;
          id?: string;
          is_demo?: boolean | null;
          name: string;
          plan_type?: string | null;
          settings?: Json | null;
          status?: string;
          subscription_end_at?: string | null;
          subscription_start_at?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_demo?: boolean | null;
          name?: string;
          plan_type?: string | null;
          settings?: Json | null;
          status?: string;
          subscription_end_at?: string | null;
          subscription_start_at?: string | null;
        };
        Relationships: [];
      };
      demo_message_templates: {
        Row: {
          delay_seconds: number;
          enabled: boolean;
          message_template: string;
          template_key: string;
          updated_at: string;
        };
        Insert: {
          delay_seconds: number;
          enabled?: boolean;
          message_template: string;
          template_key: string;
          updated_at?: string;
        };
        Update: {
          delay_seconds?: number;
          enabled?: boolean;
          message_template?: string;
          template_key?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      demo_leads: {
        Row: {
          auth_user_id: string;
          business_name: string;
          company_id: string;
          contact_name: string;
          converted_at: string | null;
          created_at: string;
          follow_up_queue_id: string | null;
          id: string;
          info_queue_id: string | null;
          industry: string;
          lead_status: string;
          phone: string;
          welcome_queue_id: string | null;
          whatsapp_consent: boolean;
          whatsapp_consented_at: string | null;
        };
        Insert: {
          auth_user_id: string;
          business_name: string;
          company_id: string;
          contact_name: string;
          converted_at?: string | null;
          created_at?: string;
          follow_up_queue_id?: string | null;
          id?: string;
          info_queue_id?: string | null;
          industry: string;
          lead_status?: string;
          phone: string;
          welcome_queue_id?: string | null;
          whatsapp_consent?: boolean;
          whatsapp_consented_at?: string | null;
        };
        Update: {
          auth_user_id?: string;
          business_name?: string;
          company_id?: string;
          contact_name?: string;
          converted_at?: string | null;
          created_at?: string;
          follow_up_queue_id?: string | null;
          id?: string;
          info_queue_id?: string | null;
          industry?: string;
          lead_status?: string;
          phone?: string;
          welcome_queue_id?: string | null;
          whatsapp_consent?: boolean;
          whatsapp_consented_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'demo_leads_auth_user_id_fkey';
            columns: ['auth_user_id'];
            isOneToOne: true;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'demo_leads_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: true;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'demo_leads_follow_up_queue_id_fkey';
            columns: ['follow_up_queue_id'];
            isOneToOne: false;
            referencedRelation: 'crm_wa_queue';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'demo_leads_info_queue_id_fkey';
            columns: ['info_queue_id'];
            isOneToOne: false;
            referencedRelation: 'crm_wa_queue';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'demo_leads_welcome_queue_id_fkey';
            columns: ['welcome_queue_id'];
            isOneToOne: false;
            referencedRelation: 'crm_wa_queue';
            referencedColumns: ['id'];
          },
        ];
      };
      crm_marketing_contacts: {
        Row: {
          allergies_and_conditions: string | null;
          birthday: string | null;
          company_id: string;
          created_at: string;
          customer_segment: string | null;
          customer_segment_manual: boolean;
          document_number: string | null;
          email: string | null;
          id: string;
          internal_notes: string | null;
          is_archived: boolean | null;
          last_visit_date: string | null;
          name: string | null;
          notes: string | null;
          opt_in_source: string | null;
          phone: string;
          phone_normalized: string | null;
          preferences: string | null;
          tags: string[] | null;
          total_spent: number | null;
          total_visits: number | null;
          updated_at: string | null;
        };
        Insert: {
          allergies_and_conditions?: string | null;
          birthday?: string | null;
          company_id: string;
          created_at?: string;
          customer_segment?: string | null;
          customer_segment_manual?: boolean;
          document_number?: string | null;
          email?: string | null;
          id?: string;
          internal_notes?: string | null;
          is_archived?: boolean | null;
          last_visit_date?: string | null;
          name?: string | null;
          notes?: string | null;
          opt_in_source?: string | null;
          phone: string;
          phone_normalized?: string | null;
          preferences?: string | null;
          tags?: string[] | null;
          total_spent?: number | null;
          total_visits?: number | null;
          updated_at?: string | null;
        };
        Update: {
          allergies_and_conditions?: string | null;
          birthday?: string | null;
          company_id?: string;
          created_at?: string;
          customer_segment?: string | null;
          customer_segment_manual?: boolean;
          document_number?: string | null;
          email?: string | null;
          id?: string;
          internal_notes?: string | null;
          is_archived?: boolean | null;
          last_visit_date?: string | null;
          name?: string | null;
          notes?: string | null;
          opt_in_source?: string | null;
          phone?: string;
          phone_normalized?: string | null;
          preferences?: string | null;
          tags?: string[] | null;
          total_spent?: number | null;
          total_visits?: number | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'crm_marketing_contacts_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      crm_wa_campaigns: {
        Row: {
          company_id: string;
          completed_at: string | null;
          created_at: string;
          failed_count: number | null;
          id: string;
          max_delay_sec: number | null;
          message_template: string;
          min_delay_sec: number | null;
          name: string;
          replied_count: number | null;
          sent_count: number | null;
          sequence: Json | null;
          started_at: string | null;
          status: string;
          total_contacts: number | null;
        };
        Insert: {
          company_id: string;
          completed_at?: string | null;
          created_at?: string;
          failed_count?: number | null;
          id?: string;
          max_delay_sec?: number | null;
          message_template: string;
          min_delay_sec?: number | null;
          name: string;
          replied_count?: number | null;
          sent_count?: number | null;
          sequence?: Json | null;
          started_at?: string | null;
          status?: string;
          total_contacts?: number | null;
        };
        Update: {
          company_id?: string;
          completed_at?: string | null;
          created_at?: string;
          failed_count?: number | null;
          id?: string;
          max_delay_sec?: number | null;
          message_template?: string;
          min_delay_sec?: number | null;
          name?: string;
          replied_count?: number | null;
          sent_count?: number | null;
          sequence?: Json | null;
          started_at?: string | null;
          status?: string;
          total_contacts?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'crm_wa_campaigns_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      crm_wa_queue: {
        Row: {
          attempt_count: number;
          campaign_id: string | null;
          company_id: string;
          contact_id: string | null;
          created_at: string;
          delay_after_ms: number | null;
          error_message: string | null;
          id: string;
          idempotency_key: string;
          last_error_at: string | null;
          last_error_code: string | null;
          lease_expires_at: string | null;
          lease_owner: string | null;
          max_attempts: number;
          media_url: string | null;
          message: string;
          message_type: string;
          next_attempt_at: string;
          phone: string;
          priority: number;
          processing_started_at: string | null;
          provider_message_id: string | null;
          replied: boolean | null;
          scheduled_for: string | null;
          sent_at: string | null;
          status: string;
          visit_id: string | null;
        };
        Insert: {
          attempt_count?: number;
          campaign_id?: string | null;
          company_id: string;
          contact_id?: string | null;
          created_at?: string;
          delay_after_ms?: number | null;
          error_message?: string | null;
          id?: string;
          idempotency_key?: string;
          last_error_at?: string | null;
          last_error_code?: string | null;
          lease_expires_at?: string | null;
          lease_owner?: string | null;
          max_attempts?: number;
          media_url?: string | null;
          message: string;
          message_type?: string;
          next_attempt_at?: string;
          phone: string;
          priority?: number;
          processing_started_at?: string | null;
          provider_message_id?: string | null;
          replied?: boolean | null;
          scheduled_for?: string | null;
          sent_at?: string | null;
          status?: string;
          visit_id?: string | null;
        };
        Update: {
          attempt_count?: number;
          campaign_id?: string | null;
          company_id?: string;
          contact_id?: string | null;
          created_at?: string;
          delay_after_ms?: number | null;
          error_message?: string | null;
          id?: string;
          idempotency_key?: string;
          last_error_at?: string | null;
          last_error_code?: string | null;
          lease_expires_at?: string | null;
          lease_owner?: string | null;
          max_attempts?: number;
          media_url?: string | null;
          message?: string;
          message_type?: string;
          next_attempt_at?: string;
          phone?: string;
          priority?: number;
          processing_started_at?: string | null;
          provider_message_id?: string | null;
          replied?: boolean | null;
          scheduled_for?: string | null;
          sent_at?: string | null;
          status?: string;
          visit_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'crm_queue_campaign_tenant_fkey';
            columns: ['campaign_id', 'company_id'];
            isOneToOne: false;
            referencedRelation: 'crm_wa_campaigns';
            referencedColumns: ['id', 'company_id'];
          },
          {
            foreignKeyName: 'crm_queue_contact_tenant_fkey';
            columns: ['contact_id', 'company_id'];
            isOneToOne: false;
            referencedRelation: 'crm_marketing_contacts';
            referencedColumns: ['id', 'company_id'];
          },
          {
            foreignKeyName: 'crm_queue_contact_tenant_fkey';
            columns: ['contact_id', 'company_id'];
            isOneToOne: false;
            referencedRelation: 'view_crm_profiles';
            referencedColumns: ['id', 'company_id'];
          },
          {
            foreignKeyName: 'crm_queue_visit_tenant_fkey';
            columns: ['visit_id', 'company_id'];
            isOneToOne: false;
            referencedRelation: 'spa_visits';
            referencedColumns: ['id', 'company_id'];
          },
          {
            foreignKeyName: 'crm_wa_queue_campaign_id_fkey';
            columns: ['campaign_id'];
            isOneToOne: false;
            referencedRelation: 'crm_wa_campaigns';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'crm_wa_queue_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'crm_wa_queue_contact_id_fkey';
            columns: ['contact_id'];
            isOneToOne: false;
            referencedRelation: 'crm_marketing_contacts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'crm_wa_queue_contact_id_fkey';
            columns: ['contact_id'];
            isOneToOne: false;
            referencedRelation: 'view_crm_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'crm_wa_queue_visit_id_fkey';
            columns: ['visit_id'];
            isOneToOne: false;
            referencedRelation: 'spa_visits';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          company_id: string | null;
          created_at: string;
          full_name: string | null;
          id: string;
          role: string;
        };
        Insert: {
          company_id?: string | null;
          created_at?: string;
          full_name?: string | null;
          id: string;
          role: string;
        };
        Update: {
          company_id?: string | null;
          created_at?: string;
          full_name?: string | null;
          id?: string;
          role?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'profiles_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      spa_follow_ups: {
        Row: {
          company_id: string;
          contact_id: string;
          created_at: string | null;
          id: string;
          media_url: string | null;
          message: string;
          phone: string;
          scheduled_for: string;
          sent_at: string | null;
          status: string | null;
          type: string;
          visit_id: string | null;
        };
        Insert: {
          company_id: string;
          contact_id: string;
          created_at?: string | null;
          id?: string;
          media_url?: string | null;
          message: string;
          phone: string;
          scheduled_for: string;
          sent_at?: string | null;
          status?: string | null;
          type: string;
          visit_id?: string | null;
        };
        Update: {
          company_id?: string;
          contact_id?: string;
          created_at?: string | null;
          id?: string;
          media_url?: string | null;
          message?: string;
          phone?: string;
          scheduled_for?: string;
          sent_at?: string | null;
          status?: string | null;
          type?: string;
          visit_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'spa_follow_ups_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'spa_follow_ups_contact_id_fkey';
            columns: ['contact_id'];
            isOneToOne: false;
            referencedRelation: 'crm_marketing_contacts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'spa_follow_ups_contact_id_fkey';
            columns: ['contact_id'];
            isOneToOne: false;
            referencedRelation: 'view_crm_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'spa_follow_ups_visit_id_fkey';
            columns: ['visit_id'];
            isOneToOne: false;
            referencedRelation: 'spa_visits';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'spa_followups_contact_tenant_fkey';
            columns: ['contact_id', 'company_id'];
            isOneToOne: false;
            referencedRelation: 'crm_marketing_contacts';
            referencedColumns: ['id', 'company_id'];
          },
          {
            foreignKeyName: 'spa_followups_contact_tenant_fkey';
            columns: ['contact_id', 'company_id'];
            isOneToOne: false;
            referencedRelation: 'view_crm_profiles';
            referencedColumns: ['id', 'company_id'];
          },
          {
            foreignKeyName: 'spa_followups_visit_tenant_fkey';
            columns: ['visit_id', 'company_id'];
            isOneToOne: false;
            referencedRelation: 'spa_visits';
            referencedColumns: ['id', 'company_id'];
          },
        ];
      };
      spa_visit_events: {
        Row: {
          actor_id: string | null;
          company_id: string;
          created_at: string;
          event_type: string;
          id: number;
          payload: Json;
          visit_id: string;
        };
        Insert: {
          actor_id?: string | null;
          company_id: string;
          created_at?: string;
          event_type: string;
          id?: never;
          payload?: Json;
          visit_id: string;
        };
        Update: {
          actor_id?: string | null;
          company_id?: string;
          created_at?: string;
          event_type?: string;
          id?: never;
          payload?: Json;
          visit_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'spa_visit_events_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'spa_visit_events_visit_tenant_fkey';
            columns: ['visit_id', 'company_id'];
            isOneToOne: false;
            referencedRelation: 'spa_visits';
            referencedColumns: ['id', 'company_id'];
          },
        ];
      };
      spa_payments: {
        Row: {
          amount: number;
          company_id: string;
          created_at: string | null;
          id: string;
          idempotency_key: string | null;
          notes: string | null;
          operation_reference: string | null;
          payment_date: string | null;
          payment_method: string;
          source: string;
          visit_id: string;
        };
        Insert: {
          amount: number;
          company_id: string;
          created_at?: string | null;
          id?: string;
          idempotency_key?: string | null;
          notes?: string | null;
          operation_reference?: string | null;
          payment_date?: string | null;
          payment_method: string;
          source?: string;
          visit_id: string;
        };
        Update: {
          amount?: number;
          company_id?: string;
          created_at?: string | null;
          id?: string;
          idempotency_key?: string | null;
          notes?: string | null;
          operation_reference?: string | null;
          payment_date?: string | null;
          payment_method?: string;
          source?: string;
          visit_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'spa_payments_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'spa_payments_visit_id_fkey';
            columns: ['visit_id'];
            isOneToOne: false;
            referencedRelation: 'spa_visits';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'spa_payments_visit_tenant_fkey';
            columns: ['visit_id', 'company_id'];
            isOneToOne: false;
            referencedRelation: 'spa_visits';
            referencedColumns: ['id', 'company_id'];
          },
        ];
      };
      spa_products: {
        Row: {
          company_id: string;
          created_at: string | null;
          description: string | null;
          id: string;
          image_url: string | null;
          is_active: boolean | null;
          name: string;
          price: number;
          stock: number | null;
          updated_at: string | null;
        };
        Insert: {
          company_id: string;
          created_at?: string | null;
          description?: string | null;
          id?: string;
          image_url?: string | null;
          is_active?: boolean | null;
          name: string;
          price: number;
          stock?: number | null;
          updated_at?: string | null;
        };
        Update: {
          company_id?: string;
          created_at?: string | null;
          description?: string | null;
          id?: string;
          image_url?: string | null;
          is_active?: boolean | null;
          name?: string;
          price?: number;
          stock?: number | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'spa_products_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      spa_services: {
        Row: {
          care_image_url: string | null;
          care_instructions: string | null;
          company_id: string;
          created_at: string | null;
          description: string | null;
          duration_days: number;
          id: string;
          is_active: boolean | null;
          min_price: number | null;
          name: string;
          price: number;
          promo_price: number | null;
          updated_at: string | null;
        };
        Insert: {
          care_image_url?: string | null;
          care_instructions?: string | null;
          company_id: string;
          created_at?: string | null;
          description?: string | null;
          duration_days?: number;
          id?: string;
          is_active?: boolean | null;
          min_price?: number | null;
          name: string;
          price: number;
          promo_price?: number | null;
          updated_at?: string | null;
        };
        Update: {
          care_image_url?: string | null;
          care_instructions?: string | null;
          company_id?: string;
          created_at?: string | null;
          description?: string | null;
          duration_days?: number;
          id?: string;
          is_active?: boolean | null;
          min_price?: number | null;
          name?: string;
          price?: number;
          promo_price?: number | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'spa_services_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      spa_staff: {
        Row: {
          birthday: string | null;
          company_id: string;
          created_at: string | null;
          id: string;
          is_active: boolean | null;
          name: string;
          role: string | null;
          updated_at: string | null;
        };
        Insert: {
          birthday?: string | null;
          company_id: string;
          created_at?: string | null;
          id?: string;
          is_active?: boolean | null;
          name: string;
          role?: string | null;
          updated_at?: string | null;
        };
        Update: {
          birthday?: string | null;
          company_id?: string;
          created_at?: string | null;
          id?: string;
          is_active?: boolean | null;
          name?: string;
          role?: string | null;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'spa_staff_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      spa_staff_blocks: {
        Row: {
          block_date: string;
          company_id: string;
          created_at: string | null;
          end_time: string;
          id: string;
          reason: string | null;
          staff_id: string;
          start_time: string;
          updated_at: string | null;
        };
        Insert: {
          block_date: string;
          company_id: string;
          created_at?: string | null;
          end_time: string;
          id?: string;
          reason?: string | null;
          staff_id: string;
          start_time: string;
          updated_at?: string | null;
        };
        Update: {
          block_date?: string;
          company_id?: string;
          created_at?: string | null;
          end_time?: string;
          id?: string;
          reason?: string | null;
          staff_id?: string;
          start_time?: string;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'spa_staff_blocks_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'spa_staff_blocks_staff_id_fkey';
            columns: ['staff_id'];
            isOneToOne: false;
            referencedRelation: 'spa_staff';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'spa_staff_blocks_staff_tenant_fkey';
            columns: ['staff_id', 'company_id'];
            isOneToOne: false;
            referencedRelation: 'spa_staff';
            referencedColumns: ['id', 'company_id'];
          },
        ];
      };
      spa_staff_schedules: {
        Row: {
          company_id: string;
          created_at: string | null;
          day_of_week: number;
          end_time: string;
          id: string;
          is_working: boolean | null;
          staff_id: string;
          start_time: string;
          updated_at: string | null;
        };
        Insert: {
          company_id: string;
          created_at?: string | null;
          day_of_week: number;
          end_time?: string;
          id?: string;
          is_working?: boolean | null;
          staff_id: string;
          start_time?: string;
          updated_at?: string | null;
        };
        Update: {
          company_id?: string;
          created_at?: string | null;
          day_of_week?: number;
          end_time?: string;
          id?: string;
          is_working?: boolean | null;
          staff_id?: string;
          start_time?: string;
          updated_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'spa_staff_schedules_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'spa_staff_schedules_staff_id_fkey';
            columns: ['staff_id'];
            isOneToOne: false;
            referencedRelation: 'spa_staff';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'spa_staff_schedules_staff_tenant_fkey';
            columns: ['staff_id', 'company_id'];
            isOneToOne: false;
            referencedRelation: 'spa_staff';
            referencedColumns: ['id', 'company_id'];
          },
        ];
      };
      spa_staff_services: {
        Row: {
          company_id: string;
          service_id: string;
          staff_id: string;
        };
        Insert: {
          company_id: string;
          service_id: string;
          staff_id: string;
        };
        Update: {
          company_id?: string;
          service_id?: string;
          staff_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'spa_staff_services_company_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'spa_staff_services_service_id_fkey';
            columns: ['service_id'];
            isOneToOne: false;
            referencedRelation: 'spa_services';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'spa_staff_services_service_tenant_fkey';
            columns: ['service_id', 'company_id'];
            isOneToOne: false;
            referencedRelation: 'spa_services';
            referencedColumns: ['id', 'company_id'];
          },
          {
            foreignKeyName: 'spa_staff_services_staff_id_fkey';
            columns: ['staff_id'];
            isOneToOne: false;
            referencedRelation: 'spa_staff';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'spa_staff_services_staff_tenant_fkey';
            columns: ['staff_id', 'company_id'];
            isOneToOne: false;
            referencedRelation: 'spa_staff';
            referencedColumns: ['id', 'company_id'];
          },
        ];
      };
      spa_visits: {
        Row: {
          care_sent: boolean | null;
          company_id: string;
          completed_at: string | null;
          contact_id: string;
          created_at: string | null;
          debt_due_date: string | null;
          duration_minutes: number | null;
          follow_up_date: string | null;
          follow_up_sent: boolean | null;
          id: string;
          notes: string | null;
          payment_status: string | null;
          price_charged: number | null;
          scheduled_date: string | null;
          service_id: string;
          staff_id: string | null;
          status: string;
          visit_date: string | null;
        };
        Insert: {
          care_sent?: boolean | null;
          company_id: string;
          completed_at?: string | null;
          contact_id: string;
          created_at?: string | null;
          debt_due_date?: string | null;
          duration_minutes?: number | null;
          follow_up_date?: string | null;
          follow_up_sent?: boolean | null;
          id?: string;
          notes?: string | null;
          payment_status?: string | null;
          price_charged?: number | null;
          scheduled_date?: string | null;
          service_id: string;
          staff_id?: string | null;
          status?: string;
          visit_date?: string | null;
        };
        Update: {
          care_sent?: boolean | null;
          company_id?: string;
          completed_at?: string | null;
          contact_id?: string;
          created_at?: string | null;
          debt_due_date?: string | null;
          duration_minutes?: number | null;
          follow_up_date?: string | null;
          follow_up_sent?: boolean | null;
          id?: string;
          notes?: string | null;
          payment_status?: string | null;
          price_charged?: number | null;
          scheduled_date?: string | null;
          service_id?: string;
          staff_id?: string | null;
          status?: string;
          visit_date?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'spa_visits_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'spa_visits_contact_id_fkey';
            columns: ['contact_id'];
            isOneToOne: false;
            referencedRelation: 'crm_marketing_contacts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'spa_visits_contact_id_fkey';
            columns: ['contact_id'];
            isOneToOne: false;
            referencedRelation: 'view_crm_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'spa_visits_contact_tenant_fkey';
            columns: ['contact_id', 'company_id'];
            isOneToOne: false;
            referencedRelation: 'crm_marketing_contacts';
            referencedColumns: ['id', 'company_id'];
          },
          {
            foreignKeyName: 'spa_visits_contact_tenant_fkey';
            columns: ['contact_id', 'company_id'];
            isOneToOne: false;
            referencedRelation: 'view_crm_profiles';
            referencedColumns: ['id', 'company_id'];
          },
          {
            foreignKeyName: 'spa_visits_service_id_fkey';
            columns: ['service_id'];
            isOneToOne: false;
            referencedRelation: 'spa_services';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'spa_visits_service_tenant_fkey';
            columns: ['service_id', 'company_id'];
            isOneToOne: false;
            referencedRelation: 'spa_services';
            referencedColumns: ['id', 'company_id'];
          },
          {
            foreignKeyName: 'spa_visits_staff_id_fkey';
            columns: ['staff_id'];
            isOneToOne: false;
            referencedRelation: 'spa_staff';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'spa_visits_staff_tenant_fkey';
            columns: ['staff_id', 'company_id'];
            isOneToOne: false;
            referencedRelation: 'spa_staff';
            referencedColumns: ['id', 'company_id'];
          },
        ];
      };
      wa_webhook_events: {
        Row: {
          company_id: string;
          event_id: string;
          event_type: string;
          expires_at: string;
          id: number;
          payload_sha256: string;
          processed_at: string | null;
          provider: string;
          received_at: string;
        };
        Insert: {
          company_id: string;
          event_id: string;
          event_type: string;
          expires_at?: string;
          id?: never;
          payload_sha256: string;
          processed_at?: string | null;
          provider?: string;
          received_at?: string;
        };
        Update: {
          company_id?: string;
          event_id?: string;
          event_type?: string;
          expires_at?: string;
          id?: never;
          payload_sha256?: string;
          processed_at?: string | null;
          provider?: string;
          received_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'wa_webhook_events_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      wa_auth_state: {
        Row: {
          company_id: string;
          creds: Json;
          keys: Json;
          updated_at: string;
        };
        Insert: {
          company_id: string;
          creds: Json;
          keys: Json;
          updated_at?: string;
        };
        Update: {
          company_id?: string;
          creds?: Json;
          keys?: Json;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'wa_auth_state_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: true;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
      wa_sessions: {
        Row: {
          bb_host: string | null;
          bb_project_id: string | null;
          company_id: string;
          connection_started_at: string | null;
          consecutive_errors: number | null;
          daily_reset_at: string | null;
          daily_sent_count: number | null;
          evolution_instance_name: string | null;
          last_connected_at: string | null;
          last_disconnect_reason: string | null;
          last_message_sent_at: string | null;
          next_allowed_send_at: string | null;
          phone_number: string | null;
          status: string;
          updated_at: string;
        };
        Insert: {
          bb_host?: string | null;
          bb_project_id?: string | null;
          company_id: string;
          connection_started_at?: string | null;
          consecutive_errors?: number | null;
          daily_reset_at?: string | null;
          daily_sent_count?: number | null;
          evolution_instance_name?: string | null;
          last_connected_at?: string | null;
          last_disconnect_reason?: string | null;
          last_message_sent_at?: string | null;
          next_allowed_send_at?: string | null;
          phone_number?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          bb_host?: string | null;
          bb_project_id?: string | null;
          company_id?: string;
          connection_started_at?: string | null;
          consecutive_errors?: number | null;
          daily_reset_at?: string | null;
          daily_sent_count?: number | null;
          evolution_instance_name?: string | null;
          last_connected_at?: string | null;
          last_disconnect_reason?: string | null;
          last_message_sent_at?: string | null;
          next_allowed_send_at?: string | null;
          phone_number?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'wa_sessions_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: true;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      view_crm_profiles: {
        Row: {
          age: number | null;
          allergies_and_conditions: string | null;
          birthday: string | null;
          company_id: string | null;
          created_at: string | null;
          customer_segment: string | null;
          email: string | null;
          id: string | null;
          internal_notes: string | null;
          last_visit_date: string | null;
          name: string | null;
          phone: string | null;
          preferences: string | null;
          tags: string[] | null;
          total_spent: number | null;
          total_visits: number | null;
        };
        Insert: {
          age?: never;
          allergies_and_conditions?: string | null;
          birthday?: string | null;
          company_id?: string | null;
          created_at?: string | null;
          customer_segment?: string | null;
          email?: string | null;
          id?: string | null;
          internal_notes?: string | null;
          last_visit_date?: string | null;
          name?: string | null;
          phone?: string | null;
          preferences?: string | null;
          tags?: string[] | null;
          total_spent?: number | null;
          total_visits?: number | null;
        };
        Update: {
          age?: never;
          allergies_and_conditions?: string | null;
          birthday?: string | null;
          company_id?: string | null;
          created_at?: string | null;
          customer_segment?: string | null;
          email?: string | null;
          id?: string | null;
          internal_notes?: string | null;
          last_visit_date?: string | null;
          name?: string | null;
          phone?: string | null;
          preferences?: string | null;
          tags?: string[] | null;
          total_spent?: number | null;
          total_visits?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'crm_marketing_contacts_company_id_fkey';
            columns: ['company_id'];
            isOneToOne: false;
            referencedRelation: 'companies';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Functions: {
      rpc_check_in_visit: { Args: { p_visit_id: string }; Returns: Json };
      rpc_register_visit_with_payment: { Args: { p_visit: Json; p_payment: Json }; Returns: Json };

      auth_company_id: { Args: never; Returns: string };
      auth_role: { Args: never; Returns: string };
      check_visit_overlap: {
        Args: {
          p_duration_minutes: number;
          p_exclude_visit_id?: string;
          p_staff_id: string;
          p_visit_date: string;
        };
        Returns: boolean;
      };
      increment_campaign_failed: {
        Args: { p_campaign_id: string };
        Returns: undefined;
      };
      increment_campaign_sent: {
        Args: { p_campaign_id: string };
        Returns: undefined;
      };
      rpc_archive_contacts: {
        Args: { p_archive: boolean; p_contact_ids: string[] };
        Returns: undefined;
      };
      rpc_add_visit_payment: {
        Args: {
          p_amount: number;
          p_idempotency_key: string;
          p_notes?: string;
          p_operation_reference?: string;
          p_payment_date?: string;
          p_payment_method: string;
          p_visit_id: string;
        };
        Returns: Json;
      };
      rpc_complete_visit_with_payment: {
        Args: {
          p_debt_due_date?: string;
          p_idempotency_key?: string;
          p_initial_payment?: number;
          p_is_credit?: boolean;
          p_notes?: string;
          p_operation_reference?: string;
          p_payment_date?: string;
          p_payment_method?: string;
          p_visit_id: string;
        };
        Returns: Json;
      };
      rpc_batch_insert_marketing_contacts: {
        Args: { p_contacts: Json };
        Returns: Json;
      };
      rpc_cancel_campaign: { Args: { p_campaign_id: string }; Returns: Json };
      rpc_claim_queue_item: {
        Args: {
          p_allow_campaign?: boolean;
          p_company_id: string;
          p_lease_seconds?: number;
          p_worker_id: string;
        };
        Returns: Database['public']['Tables']['crm_wa_queue']['Row'][];
      };
      rpc_claim_evolution_webhook: {
        Args: {
          p_company_id: string;
          p_event_id: string;
          p_event_type: string;
          p_payload_sha256: string;
        };
        Returns: boolean;
      };
      rpc_cleanup_demo_companies: { Args: never; Returns: Json };
      rpc_clone_demo_company: {
        Args: { p_template_company_id: string };
        Returns: Json;
      };
      rpc_create_demo_from_lead: {
        Args: {
          p_business_name: string;
          p_contact_name: string;
          p_industry: string;
          p_phone: string;
          p_template_company_id: string;
          p_user_id: string;
          p_whatsapp_consent: boolean;
        };
        Returns: Json;
      };
      rpc_complete_evolution_webhook: {
        Args: { p_company_id: string; p_event_id: string };
        Returns: undefined;
      };
      rpc_complete_queue_item: {
        Args: {
          p_provider_message_id?: string;
          p_queue_id: string;
          p_worker_id: string;
        };
        Returns: boolean;
      };
      rpc_complete_visit: {
        Args: {
          p_debt_due_date?: string;
          p_initial_payment?: number;
          p_is_credit?: boolean;
          p_notes?: string;
          p_payment_method?: string;
          p_visit_id: string;
        };
        Returns: Json;
      };
      rpc_count_contacts_by_tag: {
        Args: { p_target_tag: string };
        Returns: number;
      };
      rpc_create_campaign: {
        Args: {
          p_max_delay_sec: number;
          p_min_delay_sec: number;
          p_name: string;
          p_sequence: Json;
          p_target_contact_ids: string[];
          p_target_raw_phones: string[];
        };
        Returns: Json;
      };
      rpc_create_visit: {
        Args: {
          p_contact_id: string;
          p_duration_minutes?: number | null;
          p_notes?: string | null;
          p_price_charged?: number | null;
          p_service_id: string;
          p_staff_id?: string | null;
          p_visit_date?: string | null;
        };
        Returns: Json;
      };
      rpc_update_visit: {
        Args: {
          p_duration_minutes?: number | null;
          p_notes?: string | null;
          p_price_charged?: number | null;
          p_service_id?: string | null;
          p_staff_id?: string | null;
          p_status?: string | null;
          p_visit_date?: string | null;
          p_visit_id: string;
        };
        Returns: Json;
      };
      rpc_reschedule_visit: {
        Args: {
          p_new_date: string;
          p_visit_id: string;
        };
        Returns: Json;
      };
      rpc_purge_demo_tenants: {
        Args: {
          p_actor_id: string;
          p_company_ids: string[];
        };
        Returns: Json;
      };
      rpc_delete_marketing_contact: {
        Args: { p_contact_id: string };
        Returns: Json;
      };
      rpc_delete_marketing_contacts_by_tag: {
        Args: { p_tag: string };
        Returns: undefined;
      };
      rpc_mark_campaign_reply: {
        Args: {
          p_company_id: string;
          p_phone: string;
          p_since: string;
        };
        Returns: boolean;
      };
      rpc_purge_expired_audit_events: {
        Args: { p_retention_days?: number };
        Returns: number;
      };
      rpc_set_visit_outcome: {
        Args: { p_status: string; p_visit_id: string };
        Returns: Json;
      };
      rpc_get_clients_metrics: {
        Args: never;
        Returns: {
          allergies_and_conditions: string;
          birthday: string;
          campaigns_count: number;
          created_at: string;
          customer_segment: string;
          email: string;
          id: string;
          internal_notes: string;
          is_archived: boolean;
          last_message_sent_at: string;
          last_reply_at: string;
          last_service_name: string;
          last_visit_at: string;
          name: string;
          phone: string;
          preferences: string;
          total_spent: number;
          total_visits: number;
        }[];
      };
      rpc_get_my_access_context: {
        Args: never;
        Returns: {
          app_role: string;
          company_id: string;
          company_status: string;
          is_demo: boolean;
          plan_type: string;
          subscription_end_at: string;
          subscription_start_at: string;
          timezone: string;
          user_id: string;
        }[];
      };
      rpc_get_spa_dashboard: { Args: never; Returns: Json };
      rpc_get_unique_tags: { Args: never; Returns: string[] };
      rpc_fail_queue_item: {
        Args: {
          p_base_delay_seconds?: number;
          p_error_code: string;
          p_error_message: string;
          p_queue_id: string;
          p_retryable: boolean;
          p_worker_id: string;
        };
        Returns: string;
      };
      rpc_mark_queue_processing: {
        Args: { p_queue_id: string; p_worker_id: string };
        Returns: boolean;
      };
      rpc_record_queue_send_failure: {
        Args: {
          p_company_id: string;
          p_next_allowed_send_at: string;
          p_reason: string;
        };
        Returns: string;
      };
      rpc_record_queue_send_success: {
        Args: {
          p_company_id: string;
          p_next_allowed_send_at: string;
        };
        Returns: undefined;
      };
      rpc_recalculate_customer_segment: {
        Args: { p_contact_id: string };
        Returns: string;
      };
      rpc_provision_tenant_for_user: {
        Args: {
          p_company_name: string;
          p_is_demo?: boolean;
          p_owner_name: string;
          p_plan_type?: string;
          p_subscription_end_at?: string;
          p_user_id: string;
        };
        Returns: string;
      };
      rpc_set_tenant_subscription: {
        Args: {
          p_company_id: string;
          p_plan_type: string;
          p_status: string;
          p_subscription_end_at: string;
        };
        Returns: Json;
      };
      rpc_set_demo_lead_status: {
        Args: {
          p_company_id: string;
          p_status: string;
        };
        Returns: Json;
      };
      rpc_update_company_settings: {
        Args: { p_name?: string; p_settings?: Json };
        Returns: Json;
      };
      rpc_upsert_marketing_contact: {
        Args: {
          p_allergies_and_conditions?: string | null;
          p_birthday?: string | null;
          p_document_number?: string | null;
          p_email?: string | null;
          p_internal_notes?: string | null;
          p_name: string | null;
          p_opt_in_source?: string | null;
          p_phone: string;
          p_preferences?: string | null;
          p_customer_segment?: string | null;
          p_customer_segment_manual?: boolean;
          p_tags: string[];
        };
        Returns: Json;
      };
      rpc_update_marketing_contact: {
        Args: { p_contact_id: string; p_values: Json };
        Returns: Json;
      };
      rpc_save_staff: {
        Args: {
          p_staff_id: string | null;
          p_name: string;
          p_role: string | null;
          p_birthday: string | null;
          p_active: boolean;
          p_services: string[];
        };
        Returns: string;
      };
      rpc_save_staff_schedules: {
        Args: { p_staff_id: string; p_schedules: Json };
        Returns: undefined;
      };
      rpc_manage_queue_message: {
        Args: {
          p_message_id: string;
          p_message?: string;
          p_scheduled_for?: string;
          p_cancel?: boolean;
        };
        Returns: undefined;
      };
      rpc_register_visit: {
        Args: {
          p_contact_id: string | null;
          p_service_id: string;
          p_staff_id: string | null;
          p_visit_date: string;
          p_price_charged?: number;
          p_notes?: string;
          p_duration_minutes?: number;
          p_status?: string;
          p_new_contact?: Json;
        };
        Returns: Json;
      };
      search_contacts: {
        Args: { search_term: string };
        Returns: {
          allergies_and_conditions: string | null;
          birthday: string | null;
          company_id: string;
          created_at: string;
          customer_segment: string | null;
          document_number: string | null;
          email: string | null;
          id: string;
          internal_notes: string | null;
          is_archived: boolean | null;
          last_visit_date: string | null;
          name: string | null;
          notes: string | null;
          opt_in_source: string | null;
          phone: string;
          phone_normalized: string | null;
          preferences: string | null;
          tags: string[] | null;
          total_spent: number | null;
          total_visits: number | null;
          updated_at: string | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'crm_marketing_contacts';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
