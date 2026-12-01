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
      admin_announcements: {
        Row: {
          audience: string
          body: string
          created_at: string
          created_by: string
          cta_label: string | null
          cta_path: string | null
          id: string
          kind: string
          recipient_ids: string[]
          sent_at: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience: string
          body: string
          created_at?: string
          created_by: string
          cta_label?: string | null
          cta_path?: string | null
          id?: string
          kind: string
          recipient_ids?: string[]
          sent_at?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          audience?: string
          body?: string
          created_at?: string
          created_by?: string
          cta_label?: string | null
          cta_path?: string | null
          id?: string
          kind?: string
          recipient_ids?: string[]
          sent_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      admin_audit_log: {
        Row: {
          action: string
          admin_user_id: string
          created_at: string | null
          details: Json | null
          id: string
          target_id: string | null
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_user_id: string
          created_at?: string | null
          details?: Json | null
          id?: string
          target_id?: string | null
          target_type: string
        }
        Update: {
          action?: string
          admin_user_id?: string
          created_at?: string | null
          details?: Json | null
          id?: string
          target_id?: string | null
          target_type?: string
        }
        Relationships: []
      }
      admin_coupons: {
        Row: {
          amount_off_cents: number | null
          created_at: string
          duration: string
          duration_in_months: number | null
          id: string
          name: string
          note: string | null
          percent_off: number | null
          stripe_coupon_id: string
        }
        ComputedFields: never
        Insert: {
          amount_off_cents?: number | null
          created_at?: string
          duration: string
          duration_in_months?: number | null
          id?: string
          name: string
          note?: string | null
          percent_off?: number | null
          stripe_coupon_id: string
        }
        Update: {
          amount_off_cents?: number | null
          created_at?: string
          duration?: string
          duration_in_months?: number | null
          id?: string
          name?: string
          note?: string | null
          percent_off?: number | null
          stripe_coupon_id?: string
        }
        Relationships: []
      }
      affiliate_abuse_flags: {
        Row: {
          created_at: string
          details: string | null
          flag_type: string
          id: string
          referral_id: string
          resolved: boolean
          resolved_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          flag_type: string
          id?: string
          referral_id: string
          resolved?: boolean
          resolved_by?: string | null
        }
        Update: {
          created_at?: string
          details?: string | null
          flag_type?: string
          id?: string
          referral_id?: string
          resolved?: boolean
          resolved_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_abuse_flags_referral_id_fkey"
            columns: ["referral_id"]
            isOneToOne: false
            referencedRelation: "affiliate_referrals"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_commissions: {
        Row: {
          affiliate_id: string
          amount: number
          created_at: string
          id: string
          note: string | null
          paid_at: string | null
          referral_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          affiliate_id: string
          amount: number
          created_at?: string
          id?: string
          note?: string | null
          paid_at?: string | null
          referral_id: string
          status?: string
        }
        Update: {
          affiliate_id?: string
          amount?: number
          created_at?: string
          id?: string
          note?: string | null
          paid_at?: string | null
          referral_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_commissions_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_commissions_referral_id_fkey"
            columns: ["referral_id"]
            isOneToOne: true
            referencedRelation: "affiliate_referrals"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_referrals: {
        Row: {
          affiliate_id: string
          created_at: string
          id: string
          ip_address: string | null
          referred_profile_id: string | null
          referred_user_id: string
        }
        ComputedFields: never
        Insert: {
          affiliate_id: string
          created_at?: string
          id?: string
          ip_address?: string | null
          referred_profile_id?: string | null
          referred_user_id: string
        }
        Update: {
          affiliate_id?: string
          created_at?: string
          id?: string
          ip_address?: string | null
          referred_profile_id?: string | null
          referred_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "affiliate_referrals_affiliate_id_fkey"
            columns: ["affiliate_id"]
            isOneToOne: false
            referencedRelation: "affiliates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_referrals_referred_profile_id_fkey"
            columns: ["referred_profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "affiliate_referrals_referred_profile_id_fkey"
            columns: ["referred_profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      affiliate_settings: {
        Row: {
          bonus_threshold: number
          commission_free_base: number
          commission_free_bonus: number
          commission_paid_base: number
          commission_paid_bonus: number
          commission_per_referral: number
          id: string
          payout_minimum: number
          program_enabled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bonus_threshold?: number
          commission_free_base?: number
          commission_free_bonus?: number
          commission_paid_base?: number
          commission_paid_bonus?: number
          commission_per_referral?: number
          id?: string
          payout_minimum?: number
          program_enabled?: boolean
          updated_at?: string
        }
        Update: {
          bonus_threshold?: number
          commission_free_base?: number
          commission_free_bonus?: number
          commission_paid_base?: number
          commission_paid_bonus?: number
          commission_per_referral?: number
          id?: string
          payout_minimum?: number
          program_enabled?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      affiliates: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          max_invites: number | null
          referral_code: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          max_invites?: number | null
          referral_code: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          max_invites?: number | null
          referral_code?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      analytics_config: {
        Row: {
          consent_retention_days: number
          created_at: string
          cutover_at: string
          id: boolean
          ip_hash_retention_days: number
          last_retention_run_at: string | null
          meta_enabled: boolean
          meta_log_retention_days: number
          meta_test_mode: boolean
          raw_retention_days: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          consent_retention_days?: number
          created_at?: string
          cutover_at?: string
          id?: boolean
          ip_hash_retention_days?: number
          last_retention_run_at?: string | null
          meta_enabled?: boolean
          meta_log_retention_days?: number
          meta_test_mode?: boolean
          raw_retention_days?: number
          updated_at?: string
        }
        Update: {
          consent_retention_days?: number
          created_at?: string
          cutover_at?: string
          id?: boolean
          ip_hash_retention_days?: number
          last_retention_run_at?: string | null
          meta_enabled?: boolean
          meta_log_retention_days?: number
          meta_test_mode?: boolean
          raw_retention_days?: number
          updated_at?: string
        }
        Relationships: []
      }
      analytics_events: {
        Row: {
          created_at: string
          event_data: Json | null
          event_type: string
          id: string
          location_id: string | null
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_data?: Json | null
          event_type: string
          id?: string
          location_id?: string | null
          restaurant_id: string
        }
        Update: {
          created_at?: string
          event_data?: Json | null
          event_type?: string
          id?: string
          location_id?: string | null
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analytics_events_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analytics_events_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "analytics_events_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      analytics_hits: {
        Row: {
          browser: string | null
          campaign_channel: string | null
          classification_reason: string | null
          consent_advertising: boolean | null
          consent_analytics: boolean | null
          country: string | null
          created_at: string
          device_category: string | null
          entry_path: string | null
          event_id: string
          event_name: string
          hub_id: string | null
          hub_kind: string | null
          id: string
          ip_hash: string | null
          ip_hash_expires_at: string | null
          is_new_visitor: boolean | null
          is_validated: boolean
          occurred_at: string
          os: string | null
          path: string | null
          props: NonNullable<Json>
          referrer: string | null
          referrer_host: string | null
          region: string | null
          scroll_depth_pct: number | null
          session_id: string
          time_on_page_ms: number | null
          traffic_class: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
          visitor_id: string | null
        }
        ComputedFields: never
        Insert: {
          browser?: string | null
          campaign_channel?: string | null
          classification_reason?: string | null
          consent_advertising?: boolean | null
          consent_analytics?: boolean | null
          country?: string | null
          created_at?: string
          device_category?: string | null
          entry_path?: string | null
          event_id: string
          event_name: string
          hub_id?: string | null
          hub_kind?: string | null
          id?: string
          ip_hash?: string | null
          ip_hash_expires_at?: string | null
          is_new_visitor?: boolean | null
          is_validated?: boolean
          occurred_at?: string
          os?: string | null
          path?: string | null
          props?: NonNullable<Json>
          referrer?: string | null
          referrer_host?: string | null
          region?: string | null
          scroll_depth_pct?: number | null
          session_id: string
          time_on_page_ms?: number | null
          traffic_class?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          visitor_id?: string | null
        }
        Update: {
          browser?: string | null
          campaign_channel?: string | null
          classification_reason?: string | null
          consent_advertising?: boolean | null
          consent_analytics?: boolean | null
          country?: string | null
          created_at?: string
          device_category?: string | null
          entry_path?: string | null
          event_id?: string
          event_name?: string
          hub_id?: string | null
          hub_kind?: string | null
          id?: string
          ip_hash?: string | null
          ip_hash_expires_at?: string | null
          is_new_visitor?: boolean | null
          is_validated?: boolean
          occurred_at?: string
          os?: string | null
          path?: string | null
          props?: NonNullable<Json>
          referrer?: string | null
          referrer_host?: string | null
          region?: string | null
          scroll_depth_pct?: number | null
          session_id?: string
          time_on_page_ms?: number | null
          traffic_class?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          visitor_id?: string | null
        }
        Relationships: []
      }
      analytics_ip_salt: {
        Row: {
          created_at: string
          salt: string
          salt_date: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          salt: string
          salt_date?: string
        }
        Update: {
          created_at?: string
          salt?: string
          salt_date?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          created_at: string
          id: string
          onboarding_default_billing: string
          paywall_enabled: boolean
          reprint_price_cents: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          onboarding_default_billing?: string
          paywall_enabled?: boolean
          reprint_price_cents?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          onboarding_default_billing?: string
          paywall_enabled?: boolean
          reprint_price_cents?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      av_meal_prep_meals: {
        Row: {
          calories: number
          carbs_g: number | null
          created_at: string
          description: string | null
          fat_g: number | null
          id: string
          image_url: string
          is_active: boolean | null
          name: string
          order_url: string | null
          protein_g: number | null
          restaurant_id: string
          sort_order: number | null
        }
        ComputedFields: never
        Insert: {
          calories: number
          carbs_g?: number | null
          created_at?: string
          description?: string | null
          fat_g?: number | null
          id?: string
          image_url: string
          is_active?: boolean | null
          name: string
          order_url?: string | null
          protein_g?: number | null
          restaurant_id: string
          sort_order?: number | null
        }
        Update: {
          calories?: number
          carbs_g?: number | null
          created_at?: string
          description?: string | null
          fat_g?: number | null
          id?: string
          image_url?: string
          is_active?: boolean | null
          name?: string
          order_url?: string | null
          protein_g?: number | null
          restaurant_id?: string
          sort_order?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "av_meal_prep_meals_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "av_meal_prep_meals_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      av_meal_prep_testimonials: {
        Row: {
          author: string
          created_at: string
          id: string
          quote: string
          restaurant_id: string
          sort_order: number | null
        }
        ComputedFields: never
        Insert: {
          author: string
          created_at?: string
          id?: string
          quote: string
          restaurant_id: string
          sort_order?: number | null
        }
        Update: {
          author?: string
          created_at?: string
          id?: string
          quote?: string
          restaurant_id?: string
          sort_order?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "av_meal_prep_testimonials_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "av_meal_prep_testimonials_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      av_trainer_bundles: {
        Row: {
          created_at: string
          cta_label: string
          cta_url: string
          description: string | null
          id: string
          is_active: boolean | null
          price_label: string | null
          restaurant_id: string
          sort_order: number | null
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cta_label?: string
          cta_url: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          price_label?: string | null
          restaurant_id: string
          sort_order?: number | null
          title: string
        }
        Update: {
          created_at?: string
          cta_label?: string
          cta_url?: string
          description?: string | null
          id?: string
          is_active?: boolean | null
          price_label?: string | null
          restaurant_id?: string
          sort_order?: number | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "av_trainer_bundles_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "av_trainer_bundles_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      banned_words: {
        Row: {
          word: string
        }
        ComputedFields: never
        Insert: {
          word: string
        }
        Update: {
          word?: string
        }
        Relationships: []
      }
      bookings: {
        Row: {
          booking_date: string
          buyer_email: string | null
          created_at: string | null
          creator_id: string
          duration_minutes: number | null
          ends_at: string | null
          id: string
          price_cents: number | null
          product_id: string
          reservation_key: string | null
          reserved_until: string | null
          start_time: string
          starts_at: string | null
          status: string
          stripe_session_id: string | null
          timezone: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          booking_date: string
          buyer_email?: string | null
          created_at?: string | null
          creator_id: string
          duration_minutes?: number | null
          ends_at?: string | null
          id?: string
          price_cents?: number | null
          product_id: string
          reservation_key?: string | null
          reserved_until?: string | null
          start_time: string
          starts_at?: string | null
          status?: string
          stripe_session_id?: string | null
          timezone?: string
          updated_at?: string | null
        }
        Update: {
          booking_date?: string
          buyer_email?: string | null
          created_at?: string | null
          creator_id?: string
          duration_minutes?: number | null
          ends_at?: string | null
          id?: string
          price_cents?: number | null
          product_id?: string
          reservation_key?: string | null
          reserved_until?: string | null
          start_time?: string
          starts_at?: string | null
          status?: string
          stripe_session_id?: string | null
          timezone?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bookings_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bookings_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "creator_products"
            referencedColumns: ["id"]
          },
        ]
      }
      business_locations: {
        Row: {
          access_status: string
          assigned_rep_id: string | null
          billing_interval: string
          billing_source: string
          business_category: string | null
          business_id: string
          city: string | null
          classification_is_manual: boolean
          coordinate_confirmed_at: string | null
          coordinate_confirmed_by: string | null
          coordinate_source: string | null
          coordinates_expires_at: string | null
          coordinates_obtained_at: string | null
          created_at: string
          current_billing_period_end: string | null
          display_name: string | null
          formatted_address: string | null
          g_category: string | null
          g_display_name: string | null
          g_formatted_address: string | null
          g_lat: number | null
          g_lng: number | null
          g_phone: string | null
          google_data_expires_at: string | null
          google_data_obtained_at: string | null
          google_place_id: string | null
          hub_kind: string
          hub_slug: string | null
          hydration_attempted_at: string | null
          hydration_error: string | null
          hydration_status: string | null
          id: string
          internal_notes: string | null
          last_payment_at: string | null
          last_visited_at: string | null
          lat: number | null
          lng: number | null
          location_id: string | null
          location_state: string
          location_state_reason: string | null
          location_state_set_at: string | null
          location_state_set_by: string | null
          location_state_source: string
          match_candidates: Json | null
          match_candidates_expires_at: string | null
          needs_review: boolean
          next_follow_up_at: string | null
          paid_through_at: string | null
          parent_location_id: string | null
          payment_attention: boolean
          payment_evidence_ref: string | null
          payment_state: string
          personal_profile_id: string | null
          phone: string | null
          place_id_verified_at: string | null
          place_status: string
          postal_code: string | null
          public_directory_opt_in: boolean
          restaurant_id: string | null
          review_reason: string | null
          state: string | null
          status_reason: string | null
          subscription_status_snapshot: string | null
          synced_at: string | null
          trial_ends_at: string | null
          updated_at: string
          visit_eligible: boolean
        }
        ComputedFields: never
        Insert: {
          access_status?: string
          assigned_rep_id?: string | null
          billing_interval?: string
          billing_source?: string
          business_category?: string | null
          business_id: string
          city?: string | null
          classification_is_manual?: boolean
          coordinate_confirmed_at?: string | null
          coordinate_confirmed_by?: string | null
          coordinate_source?: string | null
          coordinates_expires_at?: string | null
          coordinates_obtained_at?: string | null
          created_at?: string
          current_billing_period_end?: string | null
          display_name?: string | null
          formatted_address?: string | null
          g_category?: string | null
          g_display_name?: string | null
          g_formatted_address?: string | null
          g_lat?: number | null
          g_lng?: number | null
          g_phone?: string | null
          google_data_expires_at?: string | null
          google_data_obtained_at?: string | null
          google_place_id?: string | null
          hub_kind: string
          hub_slug?: string | null
          hydration_attempted_at?: string | null
          hydration_error?: string | null
          hydration_status?: string | null
          id?: string
          internal_notes?: string | null
          last_payment_at?: string | null
          last_visited_at?: string | null
          lat?: number | null
          lng?: number | null
          location_id?: string | null
          location_state?: string
          location_state_reason?: string | null
          location_state_set_at?: string | null
          location_state_set_by?: string | null
          location_state_source?: string
          match_candidates?: Json | null
          match_candidates_expires_at?: string | null
          needs_review?: boolean
          next_follow_up_at?: string | null
          paid_through_at?: string | null
          parent_location_id?: string | null
          payment_attention?: boolean
          payment_evidence_ref?: string | null
          payment_state?: string
          personal_profile_id?: string | null
          phone?: string | null
          place_id_verified_at?: string | null
          place_status?: string
          postal_code?: string | null
          public_directory_opt_in?: boolean
          restaurant_id?: string | null
          review_reason?: string | null
          state?: string | null
          status_reason?: string | null
          subscription_status_snapshot?: string | null
          synced_at?: string | null
          trial_ends_at?: string | null
          updated_at?: string
          visit_eligible?: boolean
        }
        Update: {
          access_status?: string
          assigned_rep_id?: string | null
          billing_interval?: string
          billing_source?: string
          business_category?: string | null
          business_id?: string
          city?: string | null
          classification_is_manual?: boolean
          coordinate_confirmed_at?: string | null
          coordinate_confirmed_by?: string | null
          coordinate_source?: string | null
          coordinates_expires_at?: string | null
          coordinates_obtained_at?: string | null
          created_at?: string
          current_billing_period_end?: string | null
          display_name?: string | null
          formatted_address?: string | null
          g_category?: string | null
          g_display_name?: string | null
          g_formatted_address?: string | null
          g_lat?: number | null
          g_lng?: number | null
          g_phone?: string | null
          google_data_expires_at?: string | null
          google_data_obtained_at?: string | null
          google_place_id?: string | null
          hub_kind?: string
          hub_slug?: string | null
          hydration_attempted_at?: string | null
          hydration_error?: string | null
          hydration_status?: string | null
          id?: string
          internal_notes?: string | null
          last_payment_at?: string | null
          last_visited_at?: string | null
          lat?: number | null
          lng?: number | null
          location_id?: string | null
          location_state?: string
          location_state_reason?: string | null
          location_state_set_at?: string | null
          location_state_set_by?: string | null
          location_state_source?: string
          match_candidates?: Json | null
          match_candidates_expires_at?: string | null
          needs_review?: boolean
          next_follow_up_at?: string | null
          paid_through_at?: string | null
          parent_location_id?: string | null
          payment_attention?: boolean
          payment_evidence_ref?: string | null
          payment_state?: string
          personal_profile_id?: string | null
          phone?: string | null
          place_id_verified_at?: string | null
          place_status?: string
          postal_code?: string | null
          public_directory_opt_in?: boolean
          restaurant_id?: string | null
          review_reason?: string | null
          state?: string | null
          status_reason?: string | null
          subscription_status_snapshot?: string | null
          synced_at?: string | null
          trial_ends_at?: string | null
          updated_at?: string
          visit_eligible?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "business_locations_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_locations_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_locations_parent_location_id_fkey"
            columns: ["parent_location_id"]
            isOneToOne: false
            referencedRelation: "business_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_locations_personal_profile_id_fkey"
            columns: ["personal_profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_locations_personal_profile_id_fkey"
            columns: ["personal_profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_locations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_locations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      business_merges: {
        Row: {
          actor_user_id: string | null
          created_at: string
          id: string
          moved_locations: NonNullable<Json>
          reason: string | null
          reverted_at: string | null
          reverted_by: string | null
          target_business_id: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          id?: string
          moved_locations: NonNullable<Json>
          reason?: string | null
          reverted_at?: string | null
          reverted_by?: string | null
          target_business_id: string
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          id?: string
          moved_locations?: NonNullable<Json>
          reason?: string | null
          reverted_at?: string | null
          reverted_by?: string | null
          target_business_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_merges_target_business_id_fkey"
            columns: ["target_business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          created_at: string
          id: string
          name: string
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      card_club_memberships: {
        Row: {
          admin_override: boolean
          cancellation_date: string | null
          card_club_paid_at: string | null
          card_club_stripe_subscription_id: string | null
          card_club_stripe_subscription_item_id: string | null
          checkout_intent_id: string | null
          created_at: string
          declined_at: string | null
          enrollment_date: string | null
          id: string
          last_approved_at: string | null
          last_redemption_at: string | null
          main_stripe_subscription_id: string
          plan: string
          replacement_interval_days: number
          review_reason: string | null
          status: string
          stripe_customer_id: string | null
          stripe_livemode: boolean
          stripe_price_id: string | null
          subscription_invitation_id: string | null
          total_redemptions: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          admin_override?: boolean
          cancellation_date?: string | null
          card_club_paid_at?: string | null
          card_club_stripe_subscription_id?: string | null
          card_club_stripe_subscription_item_id?: string | null
          checkout_intent_id?: string | null
          created_at?: string
          declined_at?: string | null
          enrollment_date?: string | null
          id?: string
          last_approved_at?: string | null
          last_redemption_at?: string | null
          main_stripe_subscription_id: string
          plan: string
          replacement_interval_days?: number
          review_reason?: string | null
          status: string
          stripe_customer_id?: string | null
          stripe_livemode?: boolean
          stripe_price_id?: string | null
          subscription_invitation_id?: string | null
          total_redemptions?: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          admin_override?: boolean
          cancellation_date?: string | null
          card_club_paid_at?: string | null
          card_club_stripe_subscription_id?: string | null
          card_club_stripe_subscription_item_id?: string | null
          checkout_intent_id?: string | null
          created_at?: string
          declined_at?: string | null
          enrollment_date?: string | null
          id?: string
          last_approved_at?: string | null
          last_redemption_at?: string | null
          main_stripe_subscription_id?: string
          plan?: string
          replacement_interval_days?: number
          review_reason?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_livemode?: boolean
          stripe_price_id?: string | null
          subscription_invitation_id?: string | null
          total_redemptions?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "card_club_memberships_checkout_intent_id_fkey"
            columns: ["checkout_intent_id"]
            isOneToOne: true
            referencedRelation: "checkout_intents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_club_memberships_subscription_invitation_id_fkey"
            columns: ["subscription_invitation_id"]
            isOneToOne: true
            referencedRelation: "subscription_invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      card_club_redemptions: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          design_update_note: string | null
          design_version: string
          eligibility_period_start: string
          id: string
          idempotency_key: string | null
          main_stripe_subscription_id: string | null
          membership_id: string
          printed_at: string | null
          quantity: number
          rejected_at: string | null
          rejection_reason: string | null
          requested_at: string
          shipped_at: string | null
          shipping_address: NonNullable<Json>
          status: string
          tracking_number: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          design_update_note?: string | null
          design_version?: string
          eligibility_period_start: string
          id?: string
          idempotency_key?: string | null
          main_stripe_subscription_id?: string | null
          membership_id: string
          printed_at?: string | null
          quantity: number
          rejected_at?: string | null
          rejection_reason?: string | null
          requested_at?: string
          shipped_at?: string | null
          shipping_address: NonNullable<Json>
          status?: string
          tracking_number?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          design_update_note?: string | null
          design_version?: string
          eligibility_period_start?: string
          id?: string
          idempotency_key?: string | null
          main_stripe_subscription_id?: string | null
          membership_id?: string
          printed_at?: string | null
          quantity?: number
          rejected_at?: string | null
          rejection_reason?: string | null
          requested_at?: string
          shipped_at?: string | null
          shipping_address?: NonNullable<Json>
          status?: string
          tracking_number?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_club_redemptions_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "card_club_memberships"
            referencedColumns: ["id"]
          },
        ]
      }
      card_showcase_items: {
        Row: {
          back_image_path: string | null
          business_name: string
          created_at: string
          created_by: string | null
          front_image_path: string
          hub_id: string | null
          hub_kind: string | null
          hub_screenshot_path: string | null
          hub_slug: string | null
          id: string
          is_enabled: boolean
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          back_image_path?: string | null
          business_name: string
          created_at?: string
          created_by?: string | null
          front_image_path: string
          hub_id?: string | null
          hub_kind?: string | null
          hub_screenshot_path?: string | null
          hub_slug?: string | null
          id?: string
          is_enabled?: boolean
          sort_order?: number
          updated_at?: string
        }
        Update: {
          back_image_path?: string | null
          business_name?: string
          created_at?: string
          created_by?: string | null
          front_image_path?: string
          hub_id?: string | null
          hub_kind?: string | null
          hub_screenshot_path?: string | null
          hub_slug?: string | null
          id?: string
          is_enabled?: boolean
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      checkout_intents: {
        Row: {
          activated_at: string | null
          activation_started_at: string | null
          attribution: NonNullable<Json>
          billing_interval: string
          business_details: Json | null
          card_club_price_id: string | null
          card_club_selected: boolean
          card_quantity: number
          checkout_attempt_hash: string | null
          checkout_attempt_started_at: string | null
          checkout_request_hash: string | null
          checkout_return_origin: string | null
          checkout_source: string | null
          created_at: string
          email: string | null
          id: string
          main_price_id: string
          onboarding_version: string
          paid_at: string | null
          payment_hold_at: string | null
          payment_hold_reason: string | null
          plan: string
          review_reason: string | null
          status: string
          stripe_checkout_session_id: string | null
          stripe_customer_id: string | null
          stripe_livemode: boolean
          stripe_subscription_id: string | null
          updated_at: string
          user_created_by_purchase: boolean
          user_id: string | null
          verify_email_sent_at: string | null
          welcome_email_sent_at: string | null
          welcome_email_started_at: string | null
          welcome_session_issued_at: string | null
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          activation_started_at?: string | null
          attribution?: NonNullable<Json>
          billing_interval: string
          business_details?: Json | null
          card_club_price_id?: string | null
          card_club_selected?: boolean
          card_quantity: number
          checkout_attempt_hash?: string | null
          checkout_attempt_started_at?: string | null
          checkout_request_hash?: string | null
          checkout_return_origin?: string | null
          checkout_source?: string | null
          created_at?: string
          email?: string | null
          id?: string
          main_price_id: string
          onboarding_version?: string
          paid_at?: string | null
          payment_hold_at?: string | null
          payment_hold_reason?: string | null
          plan: string
          review_reason?: string | null
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_customer_id?: string | null
          stripe_livemode?: boolean
          stripe_subscription_id?: string | null
          updated_at?: string
          user_created_by_purchase?: boolean
          user_id?: string | null
          verify_email_sent_at?: string | null
          welcome_email_sent_at?: string | null
          welcome_email_started_at?: string | null
          welcome_session_issued_at?: string | null
        }
        Update: {
          activated_at?: string | null
          activation_started_at?: string | null
          attribution?: NonNullable<Json>
          billing_interval?: string
          business_details?: Json | null
          card_club_price_id?: string | null
          card_club_selected?: boolean
          card_quantity?: number
          checkout_attempt_hash?: string | null
          checkout_attempt_started_at?: string | null
          checkout_request_hash?: string | null
          checkout_return_origin?: string | null
          checkout_source?: string | null
          created_at?: string
          email?: string | null
          id?: string
          main_price_id?: string
          onboarding_version?: string
          paid_at?: string | null
          payment_hold_at?: string | null
          payment_hold_reason?: string | null
          plan?: string
          review_reason?: string | null
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_customer_id?: string | null
          stripe_livemode?: boolean
          stripe_subscription_id?: string | null
          updated_at?: string
          user_created_by_purchase?: boolean
          user_id?: string | null
          verify_email_sent_at?: string | null
          welcome_email_sent_at?: string | null
          welcome_email_started_at?: string | null
          welcome_session_issued_at?: string | null
        }
        Relationships: []
      }
      client_errors: {
        Row: {
          component_stack: string | null
          created_at: string
          error_message: string
          id: string
          route: string | null
          stack_trace: string | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          component_stack?: string | null
          created_at?: string
          error_message: string
          id?: string
          route?: string | null
          stack_trace?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          component_stack?: string | null
          created_at?: string
          error_message?: string
          id?: string
          route?: string | null
          stack_trace?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      coach_ignored: {
        Row: {
          category: string
          created_at: string
          id: string
          ignore_until: string
          ignored_at: string
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          id?: string
          ignore_until: string
          ignored_at?: string
          restaurant_id: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          ignore_until?: string
          ignored_at?: string
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coach_ignored_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coach_ignored_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      commissions: {
        Row: {
          amount: number
          billing_cycle: string | null
          clawback_until: string | null
          commission_type: string | null
          created_at: string
          earned_on: string | null
          id: string
          note: string | null
          paid_at: string | null
          period_label: string
          personal_profile_id: string | null
          plan_tier: string | null
          points_value: number
          rep_id: string
          rep_restaurant_id: string | null
          restaurant_id: string | null
          status: string
          stripe_subscription_id: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          billing_cycle?: string | null
          clawback_until?: string | null
          commission_type?: string | null
          created_at?: string
          earned_on?: string | null
          id?: string
          note?: string | null
          paid_at?: string | null
          period_label: string
          personal_profile_id?: string | null
          plan_tier?: string | null
          points_value?: number
          rep_id: string
          rep_restaurant_id?: string | null
          restaurant_id?: string | null
          status?: string
          stripe_subscription_id?: string | null
          type: string
        }
        Update: {
          amount?: number
          billing_cycle?: string | null
          clawback_until?: string | null
          commission_type?: string | null
          created_at?: string
          earned_on?: string | null
          id?: string
          note?: string | null
          paid_at?: string | null
          period_label?: string
          personal_profile_id?: string | null
          plan_tier?: string | null
          points_value?: number
          rep_id?: string
          rep_restaurant_id?: string | null
          restaurant_id?: string | null
          status?: string
          stripe_subscription_id?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "commissions_personal_profile_id_fkey"
            columns: ["personal_profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commissions_personal_profile_id_fkey"
            columns: ["personal_profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commissions_rep_id_fkey"
            columns: ["rep_id"]
            isOneToOne: false
            referencedRelation: "sales_reps"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commissions_rep_restaurant_id_fkey"
            columns: ["rep_restaurant_id"]
            isOneToOne: false
            referencedRelation: "rep_restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commissions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "commissions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      competitors: {
        Row: {
          competitor_link: string | null
          competitor_name: string
          created_at: string
          current_review_count: number | null
          id: string
          last_checked_at: string | null
          rating: number | null
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          competitor_link?: string | null
          competitor_name: string
          created_at?: string
          current_review_count?: number | null
          id?: string
          last_checked_at?: string | null
          rating?: number | null
          restaurant_id: string
        }
        Update: {
          competitor_link?: string | null
          competitor_name?: string
          created_at?: string
          current_review_count?: number | null
          id?: string
          last_checked_at?: string | null
          rating?: number | null
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "competitors_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competitors_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_records: {
        Row: {
          action: string
          advertising: boolean
          analytics: boolean
          created_at: string
          essential: boolean
          gpc_detected: boolean
          id: string
          policy_version: string
          user_agent: string | null
          user_id: string | null
          visitor_key: string | null
        }
        ComputedFields: never
        Insert: {
          action?: string
          advertising?: boolean
          analytics?: boolean
          created_at?: string
          essential?: boolean
          gpc_detected?: boolean
          id?: string
          policy_version: string
          user_agent?: string | null
          user_id?: string | null
          visitor_key?: string | null
        }
        Update: {
          action?: string
          advertising?: boolean
          analytics?: boolean
          created_at?: string
          essential?: boolean
          gpc_detected?: boolean
          id?: string
          policy_version?: string
          user_agent?: string | null
          user_id?: string | null
          visitor_key?: string | null
        }
        Relationships: []
      }
      creator_availability: {
        Row: {
          created_at: string | null
          creator_id: string
          day_of_week: number
          end_time: string
          id: string
          start_time: string
          timezone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          creator_id: string
          day_of_week: number
          end_time: string
          id?: string
          start_time: string
          timezone?: string
        }
        Update: {
          created_at?: string | null
          creator_id?: string
          day_of_week?: number
          end_time?: string
          id?: string
          start_time?: string
          timezone?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_availability_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_availability_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_products: {
        Row: {
          booking_url: string | null
          cover_image_url: string | null
          created_at: string | null
          creator_id: string
          description: string | null
          duration_minutes: number
          file_url: string | null
          id: string
          image_urls: string[] | null
          is_active: boolean | null
          long_description: string | null
          price_cents: number
          product_type: string
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          booking_url?: string | null
          cover_image_url?: string | null
          created_at?: string | null
          creator_id: string
          description?: string | null
          duration_minutes?: number
          file_url?: string | null
          id?: string
          image_urls?: string[] | null
          is_active?: boolean | null
          long_description?: string | null
          price_cents: number
          product_type?: string
          title: string
          updated_at?: string | null
        }
        Update: {
          booking_url?: string | null
          cover_image_url?: string | null
          created_at?: string | null
          creator_id?: string
          description?: string | null
          duration_minutes?: number
          file_url?: string | null
          id?: string
          image_urls?: string[] | null
          is_active?: boolean | null
          long_description?: string | null
          price_cents?: number
          product_type?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "creator_products_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "creator_products_creator_id_fkey"
            columns: ["creator_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_purchases: {
        Row: {
          access_expires_at: string
          access_token: string
          buyer_email: string
          buyer_email_sent_at: string | null
          buyer_email_started_at: string | null
          created_at: string | null
          creator_email_sent_at: string | null
          creator_email_started_at: string | null
          id: string
          payment_status: string | null
          product_id: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string
        }
        ComputedFields: never
        Insert: {
          access_expires_at: string
          access_token: string
          buyer_email: string
          buyer_email_sent_at?: string | null
          buyer_email_started_at?: string | null
          created_at?: string | null
          creator_email_sent_at?: string | null
          creator_email_started_at?: string | null
          id?: string
          payment_status?: string | null
          product_id: string
          stripe_payment_intent_id?: string | null
          stripe_session_id: string
        }
        Update: {
          access_expires_at?: string
          access_token?: string
          buyer_email?: string
          buyer_email_sent_at?: string | null
          buyer_email_started_at?: string | null
          created_at?: string | null
          creator_email_sent_at?: string | null
          creator_email_started_at?: string | null
          id?: string
          payment_status?: string | null
          product_id?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "creator_purchases_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "creator_products"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_plans: {
        Row: {
          amount_cents: number
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          stripe_price_id: string
          stripe_product_id: string
          trial_days: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          stripe_price_id: string
          stripe_product_id: string
          trial_days?: number
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          stripe_price_id?: string
          stripe_product_id?: string
          trial_days?: number
          updated_at?: string
        }
        Relationships: []
      }
      customer_notifications: {
        Row: {
          announcement_id: string
          body: string
          created_at: string
          cta_label: string | null
          cta_path: string | null
          id: string
          kind: string
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          body: string
          created_at?: string
          cta_label?: string | null
          cta_path?: string | null
          id?: string
          kind: string
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          announcement_id?: string
          body?: string
          created_at?: string
          cta_label?: string | null
          cta_path?: string | null
          id?: string
          kind?: string
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_notifications_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "admin_announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      email_delivery_events: {
        Row: {
          event_id: string
          occurred_at: string
          received_at: string
          resend_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          occurred_at: string
          received_at?: string
          resend_id: string
          status: string
        }
        Update: {
          event_id?: string
          occurred_at?: string
          received_at?: string
          resend_id?: string
          status?: string
        }
        Relationships: []
      }
      email_sends: {
        Row: {
          delivery_status: string | null
          delivery_updated_at: string | null
          error: string | null
          id: string
          opened_at: string | null
          profile_id: string | null
          resend_id: string | null
          sent_at: string
          status: string
          subject: string
          template_key: string
          to_email: string
        }
        ComputedFields: never
        Insert: {
          delivery_status?: string | null
          delivery_updated_at?: string | null
          error?: string | null
          id?: string
          opened_at?: string | null
          profile_id?: string | null
          resend_id?: string | null
          sent_at?: string
          status: string
          subject: string
          template_key: string
          to_email: string
        }
        Update: {
          delivery_status?: string | null
          delivery_updated_at?: string | null
          error?: string | null
          id?: string
          opened_at?: string | null
          profile_id?: string | null
          resend_id?: string | null
          sent_at?: string
          status?: string
          subject?: string
          template_key?: string
          to_email?: string
        }
        Relationships: []
      }
      fulfillment_orders: {
        Row: {
          attribution: Json | null
          billing_interval: string | null
          card_club_selected: boolean | null
          checkout_intent_id: string | null
          created_at: string
          id: string
          order_source: string | null
          personal_profile_id: string | null
          plan: string
          quantity: number
          restaurant_id: string
          shipping_address_line1: string | null
          shipping_address_line2: string | null
          shipping_city: string | null
          shipping_country: string | null
          shipping_name: string | null
          shipping_postal_code: string | null
          shipping_state: string | null
          status: string
          stripe_customer_id: string | null
          stripe_livemode: boolean | null
          stripe_payment_intent_id: string | null
          stripe_subscription_id: string | null
          subscription_invitation_id: string | null
          tracking_number: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attribution?: Json | null
          billing_interval?: string | null
          card_club_selected?: boolean | null
          checkout_intent_id?: string | null
          created_at?: string
          id?: string
          order_source?: string | null
          personal_profile_id?: string | null
          plan: string
          quantity?: number
          restaurant_id: string
          shipping_address_line1?: string | null
          shipping_address_line2?: string | null
          shipping_city?: string | null
          shipping_country?: string | null
          shipping_name?: string | null
          shipping_postal_code?: string | null
          shipping_state?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_livemode?: boolean | null
          stripe_payment_intent_id?: string | null
          stripe_subscription_id?: string | null
          subscription_invitation_id?: string | null
          tracking_number?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          attribution?: Json | null
          billing_interval?: string | null
          card_club_selected?: boolean | null
          checkout_intent_id?: string | null
          created_at?: string
          id?: string
          order_source?: string | null
          personal_profile_id?: string | null
          plan?: string
          quantity?: number
          restaurant_id?: string
          shipping_address_line1?: string | null
          shipping_address_line2?: string | null
          shipping_city?: string | null
          shipping_country?: string | null
          shipping_name?: string | null
          shipping_postal_code?: string | null
          shipping_state?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_livemode?: boolean | null
          stripe_payment_intent_id?: string | null
          stripe_subscription_id?: string | null
          subscription_invitation_id?: string | null
          tracking_number?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fulfillment_orders_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fulfillment_orders_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fulfillment_orders_subscription_invitation_id_fkey"
            columns: ["subscription_invitation_id"]
            isOneToOne: true
            referencedRelation: "subscription_invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      goals: {
        Row: {
          created_at: string
          current_value: number | null
          description: string | null
          goal_type: string
          id: string
          restaurant_id: string
          status: string
          target_value: number | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_value?: number | null
          description?: string | null
          goal_type: string
          id?: string
          restaurant_id: string
          status?: string
          target_value?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          current_value?: number | null
          description?: string | null
          goal_type?: string
          id?: string
          restaurant_id?: string
          status?: string
          target_value?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "goals_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goals_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      google_review_snapshots: {
        Row: {
          captured_at: string
          id: string
          rating: number | null
          restaurant_id: string
          review_count: number
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          id?: string
          rating?: number | null
          restaurant_id: string
          review_count: number
        }
        Update: {
          captured_at?: string
          id?: string
          rating?: number | null
          restaurant_id?: string
          review_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "google_review_snapshots_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "google_review_snapshots_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      google_reviews: {
        Row: {
          attributed_to_tapaway: boolean
          author_name: string | null
          created_at: string | null
          id: number
          matched_clicks: number
          place_id: string | null
          profile_photo_url: string | null
          rating: number
          relative_time_description: string | null
          restaurant_id: string
          review_time: string | null
          source: string | null
          text: string | null
        }
        ComputedFields: never
        Insert: {
          attributed_to_tapaway?: boolean
          author_name?: string | null
          created_at?: string | null
          id?: never
          matched_clicks?: number
          place_id?: string | null
          profile_photo_url?: string | null
          rating: number
          relative_time_description?: string | null
          restaurant_id: string
          review_time?: string | null
          source?: string | null
          text?: string | null
        }
        Update: {
          attributed_to_tapaway?: boolean
          author_name?: string | null
          created_at?: string | null
          id?: never
          matched_clicks?: number
          place_id?: string | null
          profile_photo_url?: string | null
          rating?: number
          relative_time_description?: string | null
          restaurant_id?: string
          review_time?: string | null
          source?: string | null
          text?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "google_reviews_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "google_reviews_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      hub_link_checks: {
        Row: {
          admin_review_note: string | null
          admin_review_state: string
          admin_reviewed_at: string | null
          admin_reviewed_by: string | null
          attempts: number
          checked_at: string
          classification: string | null
          created_at: string
          detail: string | null
          false_positive: boolean
          false_positive_note: string | null
          final_url: string | null
          http_status: number | null
          hub_id: string
          id: string
          kind: string
          label: string | null
          slug: string | null
          status: string
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          admin_review_note?: string | null
          admin_review_state?: string
          admin_reviewed_at?: string | null
          admin_reviewed_by?: string | null
          attempts?: number
          checked_at?: string
          classification?: string | null
          created_at?: string
          detail?: string | null
          false_positive?: boolean
          false_positive_note?: string | null
          final_url?: string | null
          http_status?: number | null
          hub_id: string
          id?: string
          kind: string
          label?: string | null
          slug?: string | null
          status: string
          updated_at?: string
          url: string
        }
        Update: {
          admin_review_note?: string | null
          admin_review_state?: string
          admin_reviewed_at?: string | null
          admin_reviewed_by?: string | null
          attempts?: number
          checked_at?: string
          classification?: string | null
          created_at?: string
          detail?: string | null
          false_positive?: boolean
          false_positive_note?: string | null
          final_url?: string | null
          http_status?: number | null
          hub_id?: string
          id?: string
          kind?: string
          label?: string | null
          slug?: string | null
          status?: string
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      hub_payment_requests: {
        Row: {
          amount: number
          card_quantity: number
          checkout_attempt_created_at: string | null
          checkout_attempt_id: string
          checkout_session_expires_at: string | null
          checkout_started_at: string | null
          currency: string
          fulfilled_at: string | null
          payment_hold_at: string | null
          payment_hold_event_id: string | null
          payment_hold_reason: string | null
          profile_id: string
          request_version: string
          requested_at: string
          requested_by: string
          stripe_checkout_session_id: string | null
          stripe_subscription_id: string | null
          welcome_email_sent_at: string | null
          welcome_email_started_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number
          card_quantity?: number
          checkout_attempt_created_at?: string | null
          checkout_attempt_id?: string
          checkout_session_expires_at?: string | null
          checkout_started_at?: string | null
          currency?: string
          fulfilled_at?: string | null
          payment_hold_at?: string | null
          payment_hold_event_id?: string | null
          payment_hold_reason?: string | null
          profile_id: string
          request_version?: string
          requested_at?: string
          requested_by: string
          stripe_checkout_session_id?: string | null
          stripe_subscription_id?: string | null
          welcome_email_sent_at?: string | null
          welcome_email_started_at?: string | null
        }
        Update: {
          amount?: number
          card_quantity?: number
          checkout_attempt_created_at?: string | null
          checkout_attempt_id?: string
          checkout_session_expires_at?: string | null
          checkout_started_at?: string | null
          currency?: string
          fulfilled_at?: string | null
          payment_hold_at?: string | null
          payment_hold_event_id?: string | null
          payment_hold_reason?: string | null
          profile_id?: string
          request_version?: string
          requested_at?: string
          requested_by?: string
          stripe_checkout_session_id?: string | null
          stripe_subscription_id?: string | null
          welcome_email_sent_at?: string | null
          welcome_email_started_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hub_payment_requests_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_payment_requests_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      hub_slug_redirects: {
        Row: {
          changed_by: string | null
          created_at: string
          profile_id: string | null
          restaurant_id: string | null
          slug: string
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          profile_id?: string | null
          restaurant_id?: string | null
          slug: string
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          profile_id?: string | null
          restaurant_id?: string | null
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "hub_slug_redirects_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_slug_redirects_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_slug_redirects_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_slug_redirects_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_forms: {
        Row: {
          button_title: string
          created_at: string
          fields: NonNullable<Json>
          form_title: string
          id: string
          is_active: boolean
          profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          button_title?: string
          created_at?: string
          fields?: NonNullable<Json>
          form_title?: string
          id?: string
          is_active?: boolean
          profile_id: string
          updated_at?: string
        }
        Update: {
          button_title?: string
          created_at?: string
          fields?: NonNullable<Json>
          form_title?: string
          id?: string
          is_active?: boolean
          profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_forms_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_forms_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_submissions: {
        Row: {
          created_at: string
          form_id: string
          id: string
          profile_id: string
          submission_data: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          form_id: string
          id?: string
          profile_id: string
          submission_data?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          form_id?: string
          id?: string
          profile_id?: string
          submission_data?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "lead_submissions_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "lead_forms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_submissions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_submissions_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      legacy_allowance_claims: {
        Row: {
          created_at: string
          id: string
          idempotency_key: string | null
          period_start: string
          quantity: number
          relationship_key: string
          source_id: string
          source_kind: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          idempotency_key?: string | null
          period_start: string
          quantity: number
          relationship_key: string
          source_id: string
          source_kind: string
        }
        Update: {
          created_at?: string
          id?: string
          idempotency_key?: string | null
          period_start?: string
          quantity?: number
          relationship_key?: string
          source_id?: string
          source_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "legacy_allowance_claims_relationship_key_fkey"
            columns: ["relationship_key"]
            isOneToOne: false
            referencedRelation: "legacy_allowance_entitlements"
            referencedColumns: ["relationship_key"]
          },
        ]
      }
      legacy_allowance_entitlements: {
        Row: {
          granted_at: string
          record_count: number
          relationship_key: string
          source: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          record_count?: number
          relationship_key: string
          source?: string
        }
        Update: {
          granted_at?: string
          record_count?: number
          relationship_key?: string
          source?: string
        }
        Relationships: []
      }
      legacy_hub_migrations: {
        Row: {
          migrated_at: string
          original_slug: string
          profile_id: string
          restaurant_id: string
          restaurant_snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          migrated_at?: string
          original_slug: string
          profile_id: string
          restaurant_id: string
          restaurant_snapshot: NonNullable<Json>
        }
        Update: {
          migrated_at?: string
          original_slug?: string
          profile_id?: string
          restaurant_id?: string
          restaurant_snapshot?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "legacy_hub_migrations_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legacy_hub_migrations_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legacy_hub_migrations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legacy_hub_migrations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: true
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      link_check_runs: {
        Row: {
          created_at: string
          error: string | null
          finished_at: string | null
          hubs_checked: number
          id: string
          is_complete: boolean
          links_checked: number
          links_total: number
          started_at: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          finished_at?: string | null
          hubs_checked?: number
          id?: string
          is_complete?: boolean
          links_checked?: number
          links_total?: number
          started_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          error?: string | null
          finished_at?: string | null
          hubs_checked?: number
          id?: string
          is_complete?: boolean
          links_checked?: number
          links_total?: number
          started_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      location_status_history: {
        Row: {
          actor_user_id: string | null
          created_at: string
          field: string
          id: string
          location_id: string
          new_value: string | null
          previous_value: string | null
          reason: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          field: string
          id?: string
          location_id: string
          new_value?: string | null
          previous_value?: string | null
          reason?: string | null
          source: string
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          field?: string
          id?: string
          location_id?: string
          new_value?: string | null
          previous_value?: string | null
          reason?: string | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "location_status_history_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "business_locations"
            referencedColumns: ["id"]
          },
        ]
      }
      location_visits: {
        Row: {
          actor_user_id: string | null
          created_at: string
          id: string
          location_id: string
          notes: string | null
          outcome: string
          rep_id: string | null
          visited_at: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          id?: string
          location_id: string
          notes?: string | null
          outcome: string
          rep_id?: string | null
          visited_at?: string
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          id?: string
          location_id?: string
          notes?: string | null
          outcome?: string
          rep_id?: string | null
          visited_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "location_visits_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "business_locations"
            referencedColumns: ["id"]
          },
        ]
      }
      locations: {
        Row: {
          address: string | null
          created_at: string
          custom_slug: string | null
          directions_url: string | null
          google_review_url: string | null
          id: string
          instagram_url: string | null
          is_active: boolean
          name: string
          phone: string | null
          restaurant_id: string
          updated_at: string
          yelp_review_url: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          custom_slug?: string | null
          directions_url?: string | null
          google_review_url?: string | null
          id?: string
          instagram_url?: string | null
          is_active?: boolean
          name: string
          phone?: string | null
          restaurant_id: string
          updated_at?: string
          yelp_review_url?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string
          custom_slug?: string | null
          directions_url?: string | null
          google_review_url?: string | null
          id?: string
          instagram_url?: string | null
          is_active?: boolean
          name?: string
          phone?: string | null
          restaurant_id?: string
          updated_at?: string
          yelp_review_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "locations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "locations_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      magic_link_tokens: {
        Row: {
          created_at: string | null
          email: string
          expires_at: string
          id: string
          token_hash: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email: string
          expires_at: string
          id?: string
          token_hash: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          email?: string
          expires_at?: string
          id?: string
          token_hash?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      menu_items: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          price: string | null
          section_id: string
          sort_order: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          price?: string | null
          section_id: string
          sort_order?: number | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          price?: string | null
          section_id?: string
          sort_order?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "menu_items_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "menu_sections"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_sections: {
        Row: {
          created_at: string
          id: string
          location_id: string | null
          name: string
          restaurant_id: string
          sort_order: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          location_id?: string | null
          name: string
          restaurant_id: string
          sort_order?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          location_id?: string | null
          name?: string
          restaurant_id?: string
          sort_order?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "menu_sections_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_sections_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_sections_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      nfc_card_taps: {
        Row: {
          card_id: string
          id: string
          ip_hash: string | null
          tapped_at: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          card_id: string
          id?: string
          ip_hash?: string | null
          tapped_at?: string
          user_agent?: string | null
        }
        Update: {
          card_id?: string
          id?: string
          ip_hash?: string | null
          tapped_at?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nfc_card_taps_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "nfc_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfc_card_taps_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "nfc_cards_public"
            referencedColumns: ["id"]
          },
        ]
      }
      nfc_cards: {
        Row: {
          batch_id: string | null
          card_type: string
          claim_code_hash: string | null
          claimed_at: string | null
          created_at: string
          destination_type: string
          destination_value: string | null
          id: string
          owner_user_id: string | null
          paid_order_ref: string | null
          public_code: string
          status: string
        }
        ComputedFields: never
        Insert: {
          batch_id?: string | null
          card_type?: string
          claim_code_hash?: string | null
          claimed_at?: string | null
          created_at?: string
          destination_type?: string
          destination_value?: string | null
          id?: string
          owner_user_id?: string | null
          paid_order_ref?: string | null
          public_code: string
          status?: string
        }
        Update: {
          batch_id?: string | null
          card_type?: string
          claim_code_hash?: string | null
          claimed_at?: string | null
          created_at?: string
          destination_type?: string
          destination_value?: string | null
          id?: string
          owner_user_id?: string | null
          paid_order_ref?: string | null
          public_code?: string
          status?: string
        }
        Relationships: []
      }
      onboarding_sessions: {
        Row: {
          artwork_ready_at: string | null
          billing_address: Json | null
          business_address: string | null
          business_city: string | null
          business_link: string | null
          business_name: string | null
          checkout_intent_id: string
          completed_at: string | null
          created_at: string
          fulfillment_order_id: string | null
          google_place_id: string | null
          hub_status: string
          id: string
          logo_skipped: boolean
          logo_url: string | null
          needs_research: boolean
          personal_profile_id: string | null
          place_details: Json | null
          restaurant_id: string | null
          setup_status: string
          shipping_address: Json | null
          shipping_confirmed_at: string | null
          step: string
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          artwork_ready_at?: string | null
          billing_address?: Json | null
          business_address?: string | null
          business_city?: string | null
          business_link?: string | null
          business_name?: string | null
          checkout_intent_id: string
          completed_at?: string | null
          created_at?: string
          fulfillment_order_id?: string | null
          google_place_id?: string | null
          hub_status?: string
          id?: string
          logo_skipped?: boolean
          logo_url?: string | null
          needs_research?: boolean
          personal_profile_id?: string | null
          place_details?: Json | null
          restaurant_id?: string | null
          setup_status?: string
          shipping_address?: Json | null
          shipping_confirmed_at?: string | null
          step?: string
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          artwork_ready_at?: string | null
          billing_address?: Json | null
          business_address?: string | null
          business_city?: string | null
          business_link?: string | null
          business_name?: string | null
          checkout_intent_id?: string
          completed_at?: string | null
          created_at?: string
          fulfillment_order_id?: string | null
          google_place_id?: string | null
          hub_status?: string
          id?: string
          logo_skipped?: boolean
          logo_url?: string | null
          needs_research?: boolean
          personal_profile_id?: string | null
          place_details?: Json | null
          restaurant_id?: string | null
          setup_status?: string
          shipping_address?: Json | null
          shipping_confirmed_at?: string | null
          step?: string
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "onboarding_sessions_checkout_intent_id_fkey"
            columns: ["checkout_intent_id"]
            isOneToOne: true
            referencedRelation: "checkout_intents"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_first_config: {
        Row: {
          id: number
          payment_first_launch_at: string | null
          test_access_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          payment_first_launch_at?: string | null
          test_access_key?: string
          updated_at?: string
        }
        Update: {
          id?: number
          payment_first_launch_at?: string | null
          test_access_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      payment_reversal_holds: {
        Row: {
          created_at: string
          mode: string
          reason: string
          stripe_payment_intent_id: string
          stripe_subscription_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          mode: string
          reason: string
          stripe_payment_intent_id: string
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          mode?: string
          reason?: string
          stripe_payment_intent_id?: string
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      pending_otps: {
        Row: {
          code: string
          created_at: string
          email: string
          expires_at: string
          failed_attempts: number
          id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          email: string
          expires_at: string
          failed_attempts?: number
          id?: string
          verified_at?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          email?: string
          expires_at?: string
          failed_attempts?: number
          id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      pending_trials: {
        Row: {
          business_name: string
          business_type: string
          city: string
          created_at: string
          email: string
          id: string
          linked_restaurant_id: string | null
          state: string
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_name: string
          business_type: string
          city: string
          created_at?: string
          email: string
          id?: string
          linked_restaurant_id?: string | null
          state: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          business_name?: string
          business_type?: string
          city?: string
          created_at?: string
          email?: string
          id?: string
          linked_restaurant_id?: string | null
          state?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pending_trials_linked_restaurant_id_fkey"
            columns: ["linked_restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pending_trials_linked_restaurant_id_fkey"
            columns: ["linked_restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      personal_analytics: {
        Row: {
          created_at: string | null
          event_type: string
          id: string
          profile_id: string
          visitor_info: Json | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          event_type?: string
          id?: string
          profile_id: string
          visitor_info?: Json | null
        }
        Update: {
          created_at?: string | null
          event_type?: string
          id?: string
          profile_id?: string
          visitor_info?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "personal_analytics_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "personal_analytics_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      personal_blocks: {
        Row: {
          alignment: string | null
          block_type: string
          content: NonNullable<Json>
          created_at: string | null
          id: string
          is_active: boolean | null
          is_archived: boolean | null
          is_placeholder: boolean
          profile_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          alignment?: string | null
          block_type: string
          content?: NonNullable<Json>
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          is_archived?: boolean | null
          is_placeholder?: boolean
          profile_id: string
          sort_order?: number
        }
        Update: {
          alignment?: string | null
          block_type?: string
          content?: NonNullable<Json>
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          is_archived?: boolean | null
          is_placeholder?: boolean
          profile_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "personal_blocks_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "personal_blocks_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      personal_card_orders: {
        Row: {
          activated_at: string | null
          activation_started_at: string | null
          artwork_hash: string
          artwork_path: string | null
          artwork_revision: string
          checkout_token_hash: string
          created_at: string
          customer_name: string | null
          destinations: NonNullable<Json>
          email: string | null
          hub_links: NonNullable<Json>
          hub_name: string | null
          hub_requested: boolean
          id: string
          manifest_path: string | null
          paid_at: string | null
          personal_profile_id: string
          production_status: string
          shipping_address: Json | null
          status: string
          stripe_checkout_session_id: string | null
          stripe_customer_id: string | null
          stripe_livemode: boolean
          stripe_payment_intent_id: string | null
          stripe_subscription_id: string | null
          tracking: string | null
          updated_at: string
          user_id: string | null
          welcome_email_sent_at: string | null
          welcome_email_started_at: string | null
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          activation_started_at?: string | null
          artwork_hash: string
          artwork_path?: string | null
          artwork_revision?: string
          checkout_token_hash: string
          created_at?: string
          customer_name?: string | null
          destinations: NonNullable<Json>
          email?: string | null
          hub_links?: NonNullable<Json>
          hub_name?: string | null
          hub_requested?: boolean
          id: string
          manifest_path?: string | null
          paid_at?: string | null
          personal_profile_id?: string
          production_status?: string
          shipping_address?: Json | null
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_customer_id?: string | null
          stripe_livemode?: boolean
          stripe_payment_intent_id?: string | null
          stripe_subscription_id?: string | null
          tracking?: string | null
          updated_at?: string
          user_id?: string | null
          welcome_email_sent_at?: string | null
          welcome_email_started_at?: string | null
        }
        Update: {
          activated_at?: string | null
          activation_started_at?: string | null
          artwork_hash?: string
          artwork_path?: string | null
          artwork_revision?: string
          checkout_token_hash?: string
          created_at?: string
          customer_name?: string | null
          destinations?: NonNullable<Json>
          email?: string | null
          hub_links?: NonNullable<Json>
          hub_name?: string | null
          hub_requested?: boolean
          id?: string
          manifest_path?: string | null
          paid_at?: string | null
          personal_profile_id?: string
          production_status?: string
          shipping_address?: Json | null
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_customer_id?: string | null
          stripe_livemode?: boolean
          stripe_payment_intent_id?: string | null
          stripe_subscription_id?: string | null
          tracking?: string | null
          updated_at?: string
          user_id?: string | null
          welcome_email_sent_at?: string | null
          welcome_email_started_at?: string | null
        }
        Relationships: []
      }
      personal_card_requests: {
        Row: {
          created_at: string
          id: string
          is_addon: boolean
          legacy_card_invoice_id: string | null
          legacy_card_payment_intent_id: string | null
          legacy_card_subscription_id: string | null
          profile_id: string
          quantity: number
          request_key: string | null
          shipping_address_line1: string | null
          shipping_address_line2: string | null
          shipping_city: string | null
          shipping_country: string | null
          shipping_name: string | null
          shipping_postal_code: string | null
          shipping_state: string | null
          status: string
          stripe_session_id: string | null
          subscription_invitation_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_addon?: boolean
          legacy_card_invoice_id?: string | null
          legacy_card_payment_intent_id?: string | null
          legacy_card_subscription_id?: string | null
          profile_id: string
          quantity?: number
          request_key?: string | null
          shipping_address_line1?: string | null
          shipping_address_line2?: string | null
          shipping_city?: string | null
          shipping_country?: string | null
          shipping_name?: string | null
          shipping_postal_code?: string | null
          shipping_state?: string | null
          status?: string
          stripe_session_id?: string | null
          subscription_invitation_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_addon?: boolean
          legacy_card_invoice_id?: string | null
          legacy_card_payment_intent_id?: string | null
          legacy_card_subscription_id?: string | null
          profile_id?: string
          quantity?: number
          request_key?: string | null
          shipping_address_line1?: string | null
          shipping_address_line2?: string | null
          shipping_city?: string | null
          shipping_country?: string | null
          shipping_name?: string | null
          shipping_postal_code?: string | null
          shipping_state?: string | null
          status?: string
          stripe_session_id?: string | null
          subscription_invitation_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "personal_card_requests_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "personal_card_requests_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "personal_card_requests_subscription_invitation_id_fkey"
            columns: ["subscription_invitation_id"]
            isOneToOne: true
            referencedRelation: "subscription_invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      personal_email_captures: {
        Row: {
          created_at: string | null
          email: string | null
          id: string
          message: string | null
          name: string | null
          phone: string | null
          profile_id: string
          sms_marketing_opt_in: boolean
          sms_marketing_opt_in_at: string | null
          sms_opt_in: boolean
          sms_opt_in_at: string | null
          sms_transactional_opt_in: boolean
          sms_transactional_opt_in_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email?: string | null
          id?: string
          message?: string | null
          name?: string | null
          phone?: string | null
          profile_id: string
          sms_marketing_opt_in?: boolean
          sms_marketing_opt_in_at?: string | null
          sms_opt_in?: boolean
          sms_opt_in_at?: string | null
          sms_transactional_opt_in?: boolean
          sms_transactional_opt_in_at?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string | null
          id?: string
          message?: string | null
          name?: string | null
          phone?: string | null
          profile_id?: string
          sms_marketing_opt_in?: boolean
          sms_marketing_opt_in_at?: string | null
          sms_opt_in?: boolean
          sms_opt_in_at?: string | null
          sms_transactional_opt_in?: boolean
          sms_transactional_opt_in_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "personal_email_captures_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "personal_email_captures_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      personal_links: {
        Row: {
          cover_image_url: string | null
          created_at: string | null
          display_style: string | null
          grid_size: string | null
          id: string
          is_active: boolean | null
          is_archived: boolean | null
          is_featured: boolean | null
          is_placeholder: boolean
          label: string
          link_type: string
          pill_color: string | null
          profile_id: string
          sort_order: number | null
          thumbnail_bg_url: string | null
          thumbnail_url: string | null
          url: string
        }
        ComputedFields: never
        Insert: {
          cover_image_url?: string | null
          created_at?: string | null
          display_style?: string | null
          grid_size?: string | null
          id?: string
          is_active?: boolean | null
          is_archived?: boolean | null
          is_featured?: boolean | null
          is_placeholder?: boolean
          label: string
          link_type: string
          pill_color?: string | null
          profile_id: string
          sort_order?: number | null
          thumbnail_bg_url?: string | null
          thumbnail_url?: string | null
          url: string
        }
        Update: {
          cover_image_url?: string | null
          created_at?: string | null
          display_style?: string | null
          grid_size?: string | null
          id?: string
          is_active?: boolean | null
          is_archived?: boolean | null
          is_featured?: boolean | null
          is_placeholder?: boolean
          label?: string
          link_type?: string
          pill_color?: string | null
          profile_id?: string
          sort_order?: number | null
          thumbnail_bg_url?: string | null
          thumbnail_url?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "personal_links_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "personal_links_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      personal_profiles: {
        Row: {
          activated_at: string | null
          activated_by: string | null
          activated_card_id: string | null
          approved_at: string | null
          approved_by: string | null
          archived_at: string | null
          archived_header_image_url: string | null
          archived_header_type: string | null
          background_color: string | null
          banner_aspect: string
          banner_fit: string
          banner_image_url: string | null
          banner_original_url: string | null
          bg_style: string | null
          billing_phone: string | null
          bio: string | null
          business_phone: string | null
          button_theme: string | null
          buttons_only: boolean
          card_back_text: string | null
          card_confirmed: boolean | null
          card_confirmed_at: string | null
          card_front_headline: string | null
          card_print_pdf_path: string | null
          contact_address: string | null
          contact_button_label: string | null
          contact_company: string | null
          contact_display_style: string
          contact_email: string | null
          contact_enabled: boolean | null
          contact_name: string | null
          contact_phone: string | null
          contact_photo_url: string | null
          contact_title: string | null
          contact_website: string | null
          converted_at: string | null
          created_at: string | null
          created_by_rep_id: string | null
          delivered_at: string | null
          delivered_by: string | null
          email: string
          formatted_address: string | null
          founding_number: number | null
          full_name: string
          google_place_id: string | null
          has_card_addon: boolean
          header_color: string | null
          header_image_url: string | null
          header_type: string | null
          headline: string | null
          hub_ready_notified_at: string | null
          id: string
          is_approved: boolean
          is_founding_user: boolean
          is_stripe_onboarded: boolean | null
          legacy_allowance: boolean
          legacy_allowance_granted_at: string | null
          legacy_allowance_key: string | null
          legacy_allowance_source: string | null
          logo_bg_color: string | null
          logo_scale: string
          onboarding_source: string | null
          payment_state: string
          pfp_position: string | null
          pipeline_status: string | null
          place_city: string | null
          place_lat: number | null
          place_lng: number | null
          place_state: string | null
          place_zip: string | null
          plan_type: string | null
          print_delivered_at: string | null
          print_delivered_by: string | null
          print_downloaded_at: string | null
          print_downloaded_by: string | null
          print_notes: string | null
          print_printed_at: string | null
          print_printed_by: string | null
          print_status: string | null
          printed_at: string | null
          printed_by: string | null
          profile_photo_url: string | null
          referred_by: string | null
          rep_note: string | null
          rep_note_at: string | null
          review_note: string | null
          review_note_at: string | null
          sales_rep_id: string | null
          show_founding_badge: boolean
          show_shop_section: boolean | null
          show_username: boolean
          source: string | null
          stripe_billing_email: string | null
          stripe_connect_account_id: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          submitted_for_review_at: string | null
          subscription_status: string | null
          text_color: string | null
          trial_ends_at: string | null
          trial_extension_days: number
          updated_at: string | null
          user_id: string
          username: string
          van_handoff_channel: string | null
          van_handoff_sent_at: string | null
          vibe_id: string | null
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          activated_by?: string | null
          activated_card_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          archived_at?: string | null
          archived_header_image_url?: string | null
          archived_header_type?: string | null
          background_color?: string | null
          banner_aspect?: string
          banner_fit?: string
          banner_image_url?: string | null
          banner_original_url?: string | null
          bg_style?: string | null
          billing_phone?: string | null
          bio?: string | null
          business_phone?: string | null
          button_theme?: string | null
          buttons_only?: boolean
          card_back_text?: string | null
          card_confirmed?: boolean | null
          card_confirmed_at?: string | null
          card_front_headline?: string | null
          card_print_pdf_path?: string | null
          contact_address?: string | null
          contact_button_label?: string | null
          contact_company?: string | null
          contact_display_style?: string
          contact_email?: string | null
          contact_enabled?: boolean | null
          contact_name?: string | null
          contact_phone?: string | null
          contact_photo_url?: string | null
          contact_title?: string | null
          contact_website?: string | null
          converted_at?: string | null
          created_at?: string | null
          created_by_rep_id?: string | null
          delivered_at?: string | null
          delivered_by?: string | null
          email: string
          formatted_address?: string | null
          founding_number?: number | null
          full_name: string
          google_place_id?: string | null
          has_card_addon?: boolean
          header_color?: string | null
          header_image_url?: string | null
          header_type?: string | null
          headline?: string | null
          hub_ready_notified_at?: string | null
          id?: string
          is_approved?: boolean
          is_founding_user?: boolean
          is_stripe_onboarded?: boolean | null
          legacy_allowance?: boolean
          legacy_allowance_granted_at?: string | null
          legacy_allowance_key?: string | null
          legacy_allowance_source?: string | null
          logo_bg_color?: string | null
          logo_scale?: string
          onboarding_source?: string | null
          payment_state?: string
          pfp_position?: string | null
          pipeline_status?: string | null
          place_city?: string | null
          place_lat?: number | null
          place_lng?: number | null
          place_state?: string | null
          place_zip?: string | null
          plan_type?: string | null
          print_delivered_at?: string | null
          print_delivered_by?: string | null
          print_downloaded_at?: string | null
          print_downloaded_by?: string | null
          print_notes?: string | null
          print_printed_at?: string | null
          print_printed_by?: string | null
          print_status?: string | null
          printed_at?: string | null
          printed_by?: string | null
          profile_photo_url?: string | null
          referred_by?: string | null
          rep_note?: string | null
          rep_note_at?: string | null
          review_note?: string | null
          review_note_at?: string | null
          sales_rep_id?: string | null
          show_founding_badge?: boolean
          show_shop_section?: boolean | null
          show_username?: boolean
          source?: string | null
          stripe_billing_email?: string | null
          stripe_connect_account_id?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          submitted_for_review_at?: string | null
          subscription_status?: string | null
          text_color?: string | null
          trial_ends_at?: string | null
          trial_extension_days?: number
          updated_at?: string | null
          user_id: string
          username: string
          van_handoff_channel?: string | null
          van_handoff_sent_at?: string | null
          vibe_id?: string | null
        }
        Update: {
          activated_at?: string | null
          activated_by?: string | null
          activated_card_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          archived_at?: string | null
          archived_header_image_url?: string | null
          archived_header_type?: string | null
          background_color?: string | null
          banner_aspect?: string
          banner_fit?: string
          banner_image_url?: string | null
          banner_original_url?: string | null
          bg_style?: string | null
          billing_phone?: string | null
          bio?: string | null
          business_phone?: string | null
          button_theme?: string | null
          buttons_only?: boolean
          card_back_text?: string | null
          card_confirmed?: boolean | null
          card_confirmed_at?: string | null
          card_front_headline?: string | null
          card_print_pdf_path?: string | null
          contact_address?: string | null
          contact_button_label?: string | null
          contact_company?: string | null
          contact_display_style?: string
          contact_email?: string | null
          contact_enabled?: boolean | null
          contact_name?: string | null
          contact_phone?: string | null
          contact_photo_url?: string | null
          contact_title?: string | null
          contact_website?: string | null
          converted_at?: string | null
          created_at?: string | null
          created_by_rep_id?: string | null
          delivered_at?: string | null
          delivered_by?: string | null
          email?: string
          formatted_address?: string | null
          founding_number?: number | null
          full_name?: string
          google_place_id?: string | null
          has_card_addon?: boolean
          header_color?: string | null
          header_image_url?: string | null
          header_type?: string | null
          headline?: string | null
          hub_ready_notified_at?: string | null
          id?: string
          is_approved?: boolean
          is_founding_user?: boolean
          is_stripe_onboarded?: boolean | null
          legacy_allowance?: boolean
          legacy_allowance_granted_at?: string | null
          legacy_allowance_key?: string | null
          legacy_allowance_source?: string | null
          logo_bg_color?: string | null
          logo_scale?: string
          onboarding_source?: string | null
          payment_state?: string
          pfp_position?: string | null
          pipeline_status?: string | null
          place_city?: string | null
          place_lat?: number | null
          place_lng?: number | null
          place_state?: string | null
          place_zip?: string | null
          plan_type?: string | null
          print_delivered_at?: string | null
          print_delivered_by?: string | null
          print_downloaded_at?: string | null
          print_downloaded_by?: string | null
          print_notes?: string | null
          print_printed_at?: string | null
          print_printed_by?: string | null
          print_status?: string | null
          printed_at?: string | null
          printed_by?: string | null
          profile_photo_url?: string | null
          referred_by?: string | null
          rep_note?: string | null
          rep_note_at?: string | null
          review_note?: string | null
          review_note_at?: string | null
          sales_rep_id?: string | null
          show_founding_badge?: boolean
          show_shop_section?: boolean | null
          show_username?: boolean
          source?: string | null
          stripe_billing_email?: string | null
          stripe_connect_account_id?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          submitted_for_review_at?: string | null
          subscription_status?: string | null
          text_color?: string | null
          trial_ends_at?: string | null
          trial_extension_days?: number
          updated_at?: string | null
          user_id?: string
          username?: string
          van_handoff_channel?: string | null
          van_handoff_sent_at?: string | null
          vibe_id?: string | null
        }
        Relationships: []
      }
      places_api_log: {
        Row: {
          created_at: string
          endpoint: string
          error: string | null
          http_status: number | null
          id: string
          location_id: string | null
          ok: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          endpoint: string
          error?: string | null
          http_status?: number | null
          id?: string
          location_id?: string | null
          ok: boolean
        }
        Update: {
          created_at?: string
          endpoint?: string
          error?: string | null
          http_status?: number | null
          id?: string
          location_id?: string | null
          ok?: boolean
        }
        Relationships: []
      }
      processed_stripe_events: {
        Row: {
          event_id: string
          event_type: string
          processed_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          event_type: string
          processed_at?: string
          status?: string
        }
        Update: {
          event_id?: string
          event_type?: string
          processed_at?: string
          status?: string
        }
        Relationships: []
      }
      profile_customer_messages: {
        Row: {
          body: string
          created_at: string
          direction: string
          id: string
          profile_id: string
          provider_sid: string | null
          request_id: string | null
          status: string
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          direction: string
          id?: string
          profile_id: string
          provider_sid?: string | null
          request_id?: string | null
          status: string
          thread_id: string
        }
        Update: {
          body?: string
          created_at?: string
          direction?: string
          id?: string
          profile_id?: string
          provider_sid?: string | null
          request_id?: string | null
          status?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_customer_messages_thread_id_profile_id_fkey"
            columns: ["thread_id", "profile_id"]
            isOneToOne: false
            referencedRelation: "profile_customer_threads"
            referencedColumns: ["id", "profile_id"]
          },
        ]
      }
      profile_customer_threads: {
        Row: {
          created_at: string
          id: string
          last_inbound_at: string | null
          last_read_at: string | null
          opted_out_at: string | null
          phone: string
          profile_id: string
          review_contact_consent_at: string | null
          review_contact_consent_text: string | null
          review_contact_consent_version: number | null
          review_contact_revoked_at: string | null
          support_consent_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_inbound_at?: string | null
          last_read_at?: string | null
          opted_out_at?: string | null
          phone: string
          profile_id: string
          review_contact_consent_at?: string | null
          review_contact_consent_text?: string | null
          review_contact_consent_version?: number | null
          review_contact_revoked_at?: string | null
          support_consent_at?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          last_inbound_at?: string | null
          last_read_at?: string | null
          opted_out_at?: string | null
          phone?: string
          profile_id?: string
          review_contact_consent_at?: string | null
          review_contact_consent_text?: string | null
          review_contact_consent_version?: number | null
          review_contact_revoked_at?: string | null
          support_consent_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_customer_threads_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_customer_threads_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_hub_contact_events: {
        Row: {
          consent_text: string
          consent_version: number
          contact_allowed: boolean
          created_at: string
          id: string
          kind: string
          notification_consent: boolean
          request_id: string
          thread_id: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          consent_text: string
          consent_version: number
          contact_allowed: boolean
          created_at?: string
          id?: string
          kind: string
          notification_consent: boolean
          request_id: string
          thread_id: string
          user_agent?: string | null
        }
        Update: {
          consent_text?: string
          consent_version?: number
          contact_allowed?: boolean
          created_at?: string
          id?: string
          kind?: string
          notification_consent?: boolean
          request_id?: string
          thread_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profile_hub_contact_events_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "profile_hub_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_hub_messages: {
        Row: {
          body: string
          created_at: string
          direction: string
          id: string
          profile_id: string
          request_id: string
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          direction: string
          id?: string
          profile_id: string
          request_id: string
          thread_id: string
        }
        Update: {
          body?: string
          created_at?: string
          direction?: string
          id?: string
          profile_id?: string
          request_id?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_hub_messages_thread_id_profile_id_fkey"
            columns: ["thread_id", "profile_id"]
            isOneToOne: false
            referencedRelation: "profile_hub_threads"
            referencedColumns: ["id", "profile_id"]
          },
        ]
      }
      profile_hub_notifications: {
        Row: {
          created_at: string
          message_id: string
          provider_sid: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          message_id: string
          provider_sid?: string | null
          status: string
        }
        Update: {
          created_at?: string
          message_id?: string
          provider_sid?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_hub_notifications_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: true
            referencedRelation: "profile_hub_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_hub_threads: {
        Row: {
          closed_at: string | null
          created_at: string
          customer_read_at: string | null
          customer_started_at: string | null
          id: string
          identity_id: string
          notify_consent_at: string | null
          notify_consent_text: string | null
          notify_consent_version: number | null
          owner_read_at: string | null
          profile_id: string
          review_contact_allowed: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          customer_read_at?: string | null
          customer_started_at?: string | null
          id?: string
          identity_id: string
          notify_consent_at?: string | null
          notify_consent_text?: string | null
          notify_consent_version?: number | null
          owner_read_at?: string | null
          profile_id: string
          review_contact_allowed?: boolean
          updated_at?: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          customer_read_at?: string | null
          customer_started_at?: string | null
          id?: string
          identity_id?: string
          notify_consent_at?: string | null
          notify_consent_text?: string | null
          notify_consent_version?: number | null
          owner_read_at?: string | null
          profile_id?: string
          review_contact_allowed?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_hub_threads_identity_id_fkey"
            columns: ["identity_id"]
            isOneToOne: false
            referencedRelation: "profile_review_identities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_hub_threads_identity_id_profile_id_fkey"
            columns: ["identity_id", "profile_id"]
            isOneToOne: false
            referencedRelation: "profile_review_identities"
            referencedColumns: ["id", "profile_id"]
          },
          {
            foreignKeyName: "profile_hub_threads_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_hub_threads_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_location_subscriptions: {
        Row: {
          consent_text: string
          consent_version: number
          consented_at: string
          contact_id: string
          location_id: string
          profile_id: string
          revoked_at: string | null
        }
        ComputedFields: never
        Insert: {
          consent_text: string
          consent_version: number
          consented_at?: string
          contact_id: string
          location_id: string
          profile_id: string
          revoked_at?: string | null
        }
        Update: {
          consent_text?: string
          consent_version?: number
          consented_at?: string
          contact_id?: string
          location_id?: string
          profile_id?: string
          revoked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profile_location_subscriptions_contact_id_profile_id_fkey"
            columns: ["contact_id", "profile_id"]
            isOneToOne: false
            referencedRelation: "profile_sms_contacts"
            referencedColumns: ["id", "profile_id"]
          },
          {
            foreignKeyName: "profile_location_subscriptions_location_id_profile_id_fkey"
            columns: ["location_id", "profile_id"]
            isOneToOne: false
            referencedRelation: "profile_locations"
            referencedColumns: ["id", "profile_id"]
          },
        ]
      }
      profile_locations: {
        Row: {
          address: string | null
          created_at: string
          directions_url: string | null
          id: string
          image_url: string | null
          is_active: boolean
          is_placeholder: boolean
          name: string
          profile_id: string
          restock_note: string | null
          restocked_at: string | null
          slug: string
          sort_order: number
          subtitle: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          directions_url?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          is_placeholder?: boolean
          name: string
          profile_id: string
          restock_note?: string | null
          restocked_at?: string | null
          slug: string
          sort_order?: number
          subtitle?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          directions_url?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          is_placeholder?: boolean
          name?: string
          profile_id?: string
          restock_note?: string | null
          restocked_at?: string | null
          slug?: string
          sort_order?: number
          subtitle?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_locations_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_locations_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_review_challenges: {
        Row: {
          attempts: number
          code_hash: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          otp_consent_text: string
          otp_consent_version: number
          otp_consented_at: string
          phone: string
          profile_id: string
          sent_at: string | null
          session_hash: string | null
          user_agent: string | null
          verification_id: string | null
          verify_account_sid: string | null
          verify_checks: number
          verify_service_sid: string | null
          verify_sid: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          id: string
          otp_consent_text: string
          otp_consent_version: number
          otp_consented_at?: string
          phone: string
          profile_id: string
          sent_at?: string | null
          session_hash?: string | null
          user_agent?: string | null
          verification_id?: string | null
          verify_account_sid?: string | null
          verify_checks?: number
          verify_service_sid?: string | null
          verify_sid?: string | null
        }
        Update: {
          attempts?: number
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          otp_consent_text?: string
          otp_consent_version?: number
          otp_consented_at?: string
          phone?: string
          profile_id?: string
          sent_at?: string | null
          session_hash?: string | null
          user_agent?: string | null
          verification_id?: string | null
          verify_account_sid?: string | null
          verify_checks?: number
          verify_service_sid?: string | null
          verify_sid?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profile_review_challenges_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_review_challenges_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_review_contact_events: {
        Row: {
          consent: boolean
          consent_text: string
          consent_version: number
          created_at: string
          id: string
          review_id: string
          submission_id: string
          thread_id: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          consent: boolean
          consent_text: string
          consent_version: number
          created_at?: string
          id?: string
          review_id: string
          submission_id: string
          thread_id: string
          user_agent?: string | null
        }
        Update: {
          consent?: boolean
          consent_text?: string
          consent_version?: number
          created_at?: string
          id?: string
          review_id?: string
          submission_id?: string
          thread_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profile_review_contact_events_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "profile_reviews"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_review_contact_events_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "profile_customer_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_review_identities: {
        Row: {
          created_at: string
          id: string
          phone: string
          profile_id: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          phone: string
          profile_id: string
          verified_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          phone?: string
          profile_id?: string
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_review_identities_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_review_identities_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_review_otp_suppressions: {
        Row: {
          phone: string
          suppressed_at: string
        }
        ComputedFields: never
        Insert: {
          phone: string
          suppressed_at?: string
        }
        Update: {
          phone?: string
          suppressed_at?: string
        }
        Relationships: []
      }
      profile_review_sessions: {
        Row: {
          created_at: string
          expires_at: string
          identity_id: string
          profile_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          identity_id: string
          profile_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          identity_id?: string
          profile_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_review_sessions_identity_id_profile_id_fkey"
            columns: ["identity_id", "profile_id"]
            isOneToOne: false
            referencedRelation: "profile_review_identities"
            referencedColumns: ["id", "profile_id"]
          },
        ]
      }
      profile_review_settings: {
        Row: {
          created_at: string
          enabled: boolean
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          profile_id: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_review_settings_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_review_settings_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_review_verify_settings: {
        Row: {
          account_sid: string
          enabled: boolean
          profile_id: string
          service_sid: string
        }
        ComputedFields: never
        Insert: {
          account_sid: string
          enabled?: boolean
          profile_id: string
          service_sid: string
        }
        Update: {
          account_sid?: string
          enabled?: boolean
          profile_id?: string
          service_sid?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_review_verify_settings_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_review_verify_settings_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_review_writes: {
        Row: {
          created_at: string
          identity_id: string
          profile_id: string
          request_hash: string
          review_id: string
          sms_status: string
          submission_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          identity_id: string
          profile_id: string
          request_hash: string
          review_id: string
          sms_status: string
          submission_id: string
        }
        Update: {
          created_at?: string
          identity_id?: string
          profile_id?: string
          request_hash?: string
          review_id?: string
          sms_status?: string
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_review_writes_identity_id_profile_id_fkey"
            columns: ["identity_id", "profile_id"]
            isOneToOne: false
            referencedRelation: "profile_review_identities"
            referencedColumns: ["id", "profile_id"]
          },
          {
            foreignKeyName: "profile_review_writes_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "profile_reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_reviews: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          profile_id: string
          rating: number
          reviewer_identity_id: string | null
          submission_id: string
          updated_at: string
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          profile_id: string
          rating: number
          reviewer_identity_id?: string | null
          submission_id: string
          updated_at?: string
          visitor_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          profile_id?: string
          rating?: number
          reviewer_identity_id?: string | null
          submission_id?: string
          updated_at?: string
          visitor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_reviews_identity_profile_fk"
            columns: ["reviewer_identity_id", "profile_id"]
            isOneToOne: false
            referencedRelation: "profile_review_identities"
            referencedColumns: ["id", "profile_id"]
          },
          {
            foreignKeyName: "profile_reviews_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_reviews_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_sms_consent_events: {
        Row: {
          action: string
          consent_privacy_url: string | null
          consent_terms_url: string | null
          consent_text: string | null
          consent_version: number | null
          contact_id: string
          created_at: string
          id: string
          location_id: string | null
          profile_id: string
          source: string
          topic: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          consent_privacy_url?: string | null
          consent_terms_url?: string | null
          consent_text?: string | null
          consent_version?: number | null
          contact_id: string
          created_at?: string
          id?: string
          location_id?: string | null
          profile_id: string
          source: string
          topic: string
          user_agent?: string | null
        }
        Update: {
          action?: string
          consent_privacy_url?: string | null
          consent_terms_url?: string | null
          consent_text?: string | null
          consent_version?: number | null
          contact_id?: string
          created_at?: string
          id?: string
          location_id?: string | null
          profile_id?: string
          source?: string
          topic?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profile_sms_consent_events_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "profile_sms_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_sms_consent_events_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "profile_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_sms_consent_events_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_sms_consent_events_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_sms_contacts: {
        Row: {
          capture_id: string
          created_at: string
          id: string
          offers_consent_at: string | null
          offers_consent_text: string | null
          offers_consent_version: number | null
          offers_opt_in: boolean
          opted_out_at: string | null
          ordering_consent_at: string | null
          ordering_consent_text: string | null
          ordering_consent_version: number | null
          ordering_opt_in: boolean
          phone: string
          profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capture_id: string
          created_at?: string
          id?: string
          offers_consent_at?: string | null
          offers_consent_text?: string | null
          offers_consent_version?: number | null
          offers_opt_in?: boolean
          opted_out_at?: string | null
          ordering_consent_at?: string | null
          ordering_consent_text?: string | null
          ordering_consent_version?: number | null
          ordering_opt_in?: boolean
          phone: string
          profile_id: string
          updated_at?: string
        }
        Update: {
          capture_id?: string
          created_at?: string
          id?: string
          offers_consent_at?: string | null
          offers_consent_text?: string | null
          offers_consent_version?: number | null
          offers_opt_in?: boolean
          opted_out_at?: string | null
          ordering_consent_at?: string | null
          ordering_consent_text?: string | null
          ordering_consent_version?: number | null
          ordering_opt_in?: boolean
          phone?: string
          profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_sms_contacts_capture_id_fkey"
            columns: ["capture_id"]
            isOneToOne: true
            referencedRelation: "personal_email_captures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_sms_contacts_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_sms_contacts_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_sms_programs: {
        Row: {
          brand_name: string
          consent_version: number
          created_at: string
          frequency_text: string
          inbox_channel: string
          inbox_enabled: boolean
          opt_out_webhook_verified_at: string | null
          platform_registration_reference: string | null
          platform_sms_status: string
          platform_sms_verified_at: string | null
          privacy_url: string
          profile_id: string
          registration_reference: string | null
          reply_alert_preferences_enabled: boolean
          sender_number: string | null
          sender_status: string
          sender_verified_at: string | null
          terms_url: string
          two_way_verified_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_name: string
          consent_version?: number
          created_at?: string
          frequency_text?: string
          inbox_channel?: string
          inbox_enabled?: boolean
          opt_out_webhook_verified_at?: string | null
          platform_registration_reference?: string | null
          platform_sms_status?: string
          platform_sms_verified_at?: string | null
          privacy_url?: string
          profile_id: string
          registration_reference?: string | null
          reply_alert_preferences_enabled?: boolean
          sender_number?: string | null
          sender_status?: string
          sender_verified_at?: string | null
          terms_url?: string
          two_way_verified_at?: string | null
          updated_at?: string
        }
        Update: {
          brand_name?: string
          consent_version?: number
          created_at?: string
          frequency_text?: string
          inbox_channel?: string
          inbox_enabled?: boolean
          opt_out_webhook_verified_at?: string | null
          platform_registration_reference?: string | null
          platform_sms_status?: string
          platform_sms_verified_at?: string | null
          privacy_url?: string
          profile_id?: string
          registration_reference?: string | null
          reply_alert_preferences_enabled?: boolean
          sender_number?: string | null
          sender_status?: string
          sender_verified_at?: string | null
          terms_url?: string
          two_way_verified_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_sms_programs_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profile_sms_programs_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      promo_tokens: {
        Row: {
          created_at: string
          created_by_user_id: string
          discount_type: string
          expires_at: string
          id: string
          is_used: boolean
          reserved_at: string | null
          reserved_by: string | null
          token: string
          used_by_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by_user_id: string
          discount_type: string
          expires_at: string
          id?: string
          is_used?: boolean
          reserved_at?: string | null
          reserved_by?: string | null
          token?: string
          used_by_user_id?: string | null
        }
        Update: {
          created_at?: string
          created_by_user_id?: string
          discount_type?: string
          expires_at?: string
          id?: string
          is_used?: boolean
          reserved_at?: string | null
          reserved_by?: string | null
          token?: string
          used_by_user_id?: string | null
        }
        Relationships: []
      }
      rep_applications: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string | null
          name: string
          phone: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          message?: string | null
          name: string
          phone?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string | null
          name?: string
          phone?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
        }
        Relationships: []
      }
      rep_compensation_settings: {
        Row: {
          annual_bounty_amount: number
          base_commission_per_close: number
          bonus_amount: number
          bonus_period: string
          bonus_point_threshold: number
          bonus_threshold_closes: number
          clawback_days: number
          closer_pool_tier1_amount: number
          closer_pool_tier1_count: number
          closer_pool_tier2_amount: number
          closer_pool_tier2_count: number
          closer_pool_tier3_amount: number
          closer_pool_tier3_count: number
          created_at: string
          daily_demo_cap: number
          daily_shift_base_amount: number
          daily_shift_quota: number
          demo_bonus_amount: number
          id: string
          lite_annual_upfront: number
          lite_monthly_upfront: number
          lite_point_value: number
          quality_gate_cap_demos: number
          quality_gate_min_rate: number
          quality_gate_probation_days: number
          restaurant_annual_upfront: number
          restaurant_monthly_upfront: number
          restaurant_point_value: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          annual_bounty_amount?: number
          base_commission_per_close?: number
          bonus_amount?: number
          bonus_period?: string
          bonus_point_threshold?: number
          bonus_threshold_closes?: number
          clawback_days?: number
          closer_pool_tier1_amount?: number
          closer_pool_tier1_count?: number
          closer_pool_tier2_amount?: number
          closer_pool_tier2_count?: number
          closer_pool_tier3_amount?: number
          closer_pool_tier3_count?: number
          created_at?: string
          daily_demo_cap?: number
          daily_shift_base_amount?: number
          daily_shift_quota?: number
          demo_bonus_amount?: number
          id?: string
          lite_annual_upfront?: number
          lite_monthly_upfront?: number
          lite_point_value?: number
          quality_gate_cap_demos?: number
          quality_gate_min_rate?: number
          quality_gate_probation_days?: number
          restaurant_annual_upfront?: number
          restaurant_monthly_upfront?: number
          restaurant_point_value?: number
          updated_at?: string
        }
        Update: {
          annual_bounty_amount?: number
          base_commission_per_close?: number
          bonus_amount?: number
          bonus_period?: string
          bonus_point_threshold?: number
          bonus_threshold_closes?: number
          clawback_days?: number
          closer_pool_tier1_amount?: number
          closer_pool_tier1_count?: number
          closer_pool_tier2_amount?: number
          closer_pool_tier2_count?: number
          closer_pool_tier3_amount?: number
          closer_pool_tier3_count?: number
          created_at?: string
          daily_demo_cap?: number
          daily_shift_base_amount?: number
          daily_shift_quota?: number
          demo_bonus_amount?: number
          id?: string
          lite_annual_upfront?: number
          lite_monthly_upfront?: number
          lite_point_value?: number
          quality_gate_cap_demos?: number
          quality_gate_min_rate?: number
          quality_gate_probation_days?: number
          restaurant_annual_upfront?: number
          restaurant_monthly_upfront?: number
          restaurant_point_value?: number
          updated_at?: string
        }
        Relationships: []
      }
      rep_demo_requests: {
        Row: {
          address_line1: string
          address_line2: string | null
          city: string
          fulfilled: boolean | null
          full_name: string
          id: string
          rep_user_id: string
          requested_at: string | null
          shipped_at: string | null
          state: string
          tracking_number: string | null
          zip: string
        }
        ComputedFields: never
        Insert: {
          address_line1: string
          address_line2?: string | null
          city: string
          fulfilled?: boolean | null
          full_name: string
          id?: string
          rep_user_id: string
          requested_at?: string | null
          shipped_at?: string | null
          state: string
          tracking_number?: string | null
          zip: string
        }
        Update: {
          address_line1?: string
          address_line2?: string | null
          city?: string
          fulfilled?: boolean | null
          full_name?: string
          id?: string
          rep_user_id?: string
          requested_at?: string | null
          shipped_at?: string | null
          state?: string
          tracking_number?: string | null
          zip?: string
        }
        Relationships: []
      }
      rep_payments: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          paid_at: string
          sales_rep_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          paid_at?: string
          sales_rep_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          paid_at?: string
          sales_rep_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rep_payments_sales_rep_id_fkey"
            columns: ["sales_rep_id"]
            isOneToOne: false
            referencedRelation: "sales_reps"
            referencedColumns: ["id"]
          },
        ]
      }
      rep_payout_accounts: {
        Row: {
          account_last4: string
          account_number: string
          acknowledged_payout_policy: boolean | null
          bank_name: string | null
          created_at: string
          email_payout_notifications: boolean
          id: string
          payee_name: string
          payee_type: string
          rep_user_id: string
          routing_number: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_last4: string
          account_number: string
          acknowledged_payout_policy?: boolean | null
          bank_name?: string | null
          created_at?: string
          email_payout_notifications?: boolean
          id?: string
          payee_name: string
          payee_type: string
          rep_user_id: string
          routing_number: string
          updated_at?: string
        }
        Update: {
          account_last4?: string
          account_number?: string
          acknowledged_payout_policy?: boolean | null
          bank_name?: string | null
          created_at?: string
          email_payout_notifications?: boolean
          id?: string
          payee_name?: string
          payee_type?: string
          rep_user_id?: string
          routing_number?: string
          updated_at?: string
        }
        Relationships: []
      }
      rep_payout_history: {
        Row: {
          amount: number
          created_at: string
          email_sent_at: string | null
          id: string
          note: string | null
          paid_at: string | null
          rep_user_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          email_sent_at?: string | null
          id?: string
          note?: string | null
          paid_at?: string | null
          rep_user_id: string
          status: string
        }
        Update: {
          amount?: number
          created_at?: string
          email_sent_at?: string | null
          id?: string
          note?: string | null
          paid_at?: string | null
          rep_user_id?: string
          status?: string
        }
        Relationships: []
      }
      rep_restaurants: {
        Row: {
          closed_at: string | null
          contact_name: string | null
          created_at: string
          email: string | null
          id: string
          linked_restaurant_id: string | null
          name: string
          notes: string | null
          phone: string | null
          plan_type: string | null
          sales_rep_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          contact_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          linked_restaurant_id?: string | null
          name: string
          notes?: string | null
          phone?: string | null
          plan_type?: string | null
          sales_rep_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          closed_at?: string | null
          contact_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          linked_restaurant_id?: string | null
          name?: string
          notes?: string | null
          phone?: string | null
          plan_type?: string | null
          sales_rep_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "rep_restaurants_linked_restaurant_id_fkey"
            columns: ["linked_restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rep_restaurants_linked_restaurant_id_fkey"
            columns: ["linked_restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rep_restaurants_sales_rep_id_fkey"
            columns: ["sales_rep_id"]
            isOneToOne: false
            referencedRelation: "sales_reps"
            referencedColumns: ["id"]
          },
        ]
      }
      rep_setup_tokens: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          token: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          token: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          token?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      rep_tax_profiles: {
        Row: {
          created_at: string
          id: string
          note: string | null
          rep_user_id: string
          status: string
          updated_at: string
          w9_file_path: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          note?: string | null
          rep_user_id: string
          status?: string
          updated_at?: string
          w9_file_path?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          note?: string | null
          rep_user_id?: string
          status?: string
          updated_at?: string
          w9_file_path?: string | null
        }
        Relationships: []
      }
      restaurant_engagement: {
        Row: {
          content: string
          created_at: string | null
          id: string
          is_active: boolean | null
          options: Json | null
          restaurant_id: string
          type: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          options?: Json | null
          restaurant_id: string
          type: string
          updated_at?: string | null
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          options?: Json | null
          restaurant_id?: string
          type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_engagement_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_engagement_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_sms_campaigns: {
        Row: {
          created_at: string
          failure_count: number
          id: string
          message: string
          recipient_count: number
          restaurant_id: string
          success_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          failure_count?: number
          id?: string
          message: string
          recipient_count?: number
          restaurant_id: string
          success_count?: number
          user_id: string
        }
        Update: {
          created_at?: string
          failure_count?: number
          id?: string
          message?: string
          recipient_count?: number
          restaurant_id?: string
          success_count?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_sms_campaigns_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_sms_campaigns_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_sms_subscribers: {
        Row: {
          created_at: string
          id: string
          name: string | null
          phone: string
          restaurant_id: string
          sms_marketing_opt_in: boolean
          sms_marketing_opt_in_at: string | null
          sms_opt_in: boolean
          sms_opt_in_at: string | null
          sms_transactional_opt_in: boolean
          sms_transactional_opt_in_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name?: string | null
          phone: string
          restaurant_id: string
          sms_marketing_opt_in?: boolean
          sms_marketing_opt_in_at?: string | null
          sms_opt_in?: boolean
          sms_opt_in_at?: string | null
          sms_transactional_opt_in?: boolean
          sms_transactional_opt_in_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string | null
          phone?: string
          restaurant_id?: string
          sms_marketing_opt_in?: boolean
          sms_marketing_opt_in_at?: string | null
          sms_opt_in?: boolean
          sms_opt_in_at?: string | null
          sms_transactional_opt_in?: boolean
          sms_transactional_opt_in_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_sms_subscribers_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_sms_subscribers_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurants: {
        Row: {
          address: string | null
          ai_coach_unlocked: boolean
          avm_default_order_url: string | null
          avm_negative_label: string | null
          avm_positive_label: string | null
          avm_question_subtitle: string | null
          avm_question_title: string | null
          background_theme_style: string
          business_phone: string | null
          card_check_message: string | null
          card_check_status: string | null
          card_print_pdf_path: string | null
          created_at: string
          created_by: string | null
          custom_background_url: string | null
          custom_slug: string | null
          directions_url: string | null
          email: string | null
          expires_at: string | null
          google_place_id: string | null
          google_rating: number | null
          google_review_url: string | null
          google_user_ratings_total: number | null
          greeting_name: string | null
          has_loss_protection: boolean
          header_subtitle: string | null
          header_title: string | null
          hub_background_style: string | null
          hub_ready_notified_at: string | null
          id: string
          instagram_url: string | null
          is_approved: boolean
          is_demo_account: boolean | null
          is_legacy_user: boolean
          last_google_sync_at: string | null
          legacy_allowance: boolean
          legacy_allowance_granted_at: string | null
          legacy_allowance_key: string | null
          legacy_allowance_source: string | null
          logo_url: string | null
          meal_order_url: string | null
          menu_image_url: string | null
          menu_title: string | null
          next_billing_date: string | null
          onboarding_completed: boolean | null
          onboarding_step: number | null
          owner_id: string | null
          owner_name: string | null
          owner_phone: string | null
          payment_state: string
          phone: string | null
          pipeline_status: string
          plan_type: string | null
          primary_color: string
          restaurant_name: string
          review_hub_url: string | null
          sales_rep_id: string | null
          secondary_color: string
          settings: Json | null
          slug_locked_at: string | null
          stripe_customer_id: string | null
          stripe_portal_url: string | null
          stripe_subscription_id: string | null
          subscription_status: string | null
          trial_ends_at: string | null
          type: string | null
          updated_at: string
          website_url: string | null
          yelp_business_id: string | null
          yelp_review_url: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          ai_coach_unlocked?: boolean
          avm_default_order_url?: string | null
          avm_negative_label?: string | null
          avm_positive_label?: string | null
          avm_question_subtitle?: string | null
          avm_question_title?: string | null
          background_theme_style?: string
          business_phone?: string | null
          card_check_message?: string | null
          card_check_status?: string | null
          card_print_pdf_path?: string | null
          created_at?: string
          created_by?: string | null
          custom_background_url?: string | null
          custom_slug?: string | null
          directions_url?: string | null
          email?: string | null
          expires_at?: string | null
          google_place_id?: string | null
          google_rating?: number | null
          google_review_url?: string | null
          google_user_ratings_total?: number | null
          greeting_name?: string | null
          has_loss_protection?: boolean
          header_subtitle?: string | null
          header_title?: string | null
          hub_background_style?: string | null
          hub_ready_notified_at?: string | null
          id?: string
          instagram_url?: string | null
          is_approved?: boolean
          is_demo_account?: boolean | null
          is_legacy_user?: boolean
          last_google_sync_at?: string | null
          legacy_allowance?: boolean
          legacy_allowance_granted_at?: string | null
          legacy_allowance_key?: string | null
          legacy_allowance_source?: string | null
          logo_url?: string | null
          meal_order_url?: string | null
          menu_image_url?: string | null
          menu_title?: string | null
          next_billing_date?: string | null
          onboarding_completed?: boolean | null
          onboarding_step?: number | null
          owner_id?: string | null
          owner_name?: string | null
          owner_phone?: string | null
          payment_state?: string
          phone?: string | null
          pipeline_status?: string
          plan_type?: string | null
          primary_color?: string
          restaurant_name: string
          review_hub_url?: string | null
          sales_rep_id?: string | null
          secondary_color?: string
          settings?: Json | null
          slug_locked_at?: string | null
          stripe_customer_id?: string | null
          stripe_portal_url?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string | null
          trial_ends_at?: string | null
          type?: string | null
          updated_at?: string
          website_url?: string | null
          yelp_business_id?: string | null
          yelp_review_url?: string | null
        }
        Update: {
          address?: string | null
          ai_coach_unlocked?: boolean
          avm_default_order_url?: string | null
          avm_negative_label?: string | null
          avm_positive_label?: string | null
          avm_question_subtitle?: string | null
          avm_question_title?: string | null
          background_theme_style?: string
          business_phone?: string | null
          card_check_message?: string | null
          card_check_status?: string | null
          card_print_pdf_path?: string | null
          created_at?: string
          created_by?: string | null
          custom_background_url?: string | null
          custom_slug?: string | null
          directions_url?: string | null
          email?: string | null
          expires_at?: string | null
          google_place_id?: string | null
          google_rating?: number | null
          google_review_url?: string | null
          google_user_ratings_total?: number | null
          greeting_name?: string | null
          has_loss_protection?: boolean
          header_subtitle?: string | null
          header_title?: string | null
          hub_background_style?: string | null
          hub_ready_notified_at?: string | null
          id?: string
          instagram_url?: string | null
          is_approved?: boolean
          is_demo_account?: boolean | null
          is_legacy_user?: boolean
          last_google_sync_at?: string | null
          legacy_allowance?: boolean
          legacy_allowance_granted_at?: string | null
          legacy_allowance_key?: string | null
          legacy_allowance_source?: string | null
          logo_url?: string | null
          meal_order_url?: string | null
          menu_image_url?: string | null
          menu_title?: string | null
          next_billing_date?: string | null
          onboarding_completed?: boolean | null
          onboarding_step?: number | null
          owner_id?: string | null
          owner_name?: string | null
          owner_phone?: string | null
          payment_state?: string
          phone?: string | null
          pipeline_status?: string
          plan_type?: string | null
          primary_color?: string
          restaurant_name?: string
          review_hub_url?: string | null
          sales_rep_id?: string | null
          secondary_color?: string
          settings?: Json | null
          slug_locked_at?: string | null
          stripe_customer_id?: string | null
          stripe_portal_url?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string | null
          trial_ends_at?: string | null
          type?: string | null
          updated_at?: string
          website_url?: string | null
          yelp_business_id?: string | null
          yelp_review_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "restaurants_sales_rep_id_fkey"
            columns: ["sales_rep_id"]
            isOneToOne: false
            referencedRelation: "sales_reps"
            referencedColumns: ["id"]
          },
        ]
      }
      review_request_sends: {
        Row: {
          campaign_id: string | null
          id: string
          phone_hash: string
          profile_id: string | null
          restaurant_id: string | null
          sent_at: string
          sent_via: string
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          id?: string
          phone_hash: string
          profile_id?: string | null
          restaurant_id?: string | null
          sent_at?: string
          sent_via?: string
        }
        Update: {
          campaign_id?: string | null
          id?: string
          phone_hash?: string
          profile_id?: string | null
          restaurant_id?: string | null
          sent_at?: string
          sent_via?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_request_sends_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_request_sends_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_request_sends_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_request_sends_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      review_sentiments: {
        Row: {
          ai_reply: string | null
          created_at: string
          id: string
          platform: string
          rating: number | null
          restaurant_id: string
          review_text: string
          reviewer_name: string | null
          sentiment: string
          sentiment_score: number | null
        }
        ComputedFields: never
        Insert: {
          ai_reply?: string | null
          created_at?: string
          id?: string
          platform: string
          rating?: number | null
          restaurant_id: string
          review_text: string
          reviewer_name?: string | null
          sentiment: string
          sentiment_score?: number | null
        }
        Update: {
          ai_reply?: string | null
          created_at?: string
          id?: string
          platform?: string
          rating?: number | null
          restaurant_id?: string
          review_text?: string
          reviewer_name?: string | null
          sentiment?: string
          sentiment_score?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "review_sentiments_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_sentiments_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      route_stops: {
        Row: {
          created_at: string
          excluded: boolean
          excluded_reason: string | null
          google_eta: string | null
          google_leg_distance_meters: number | null
          google_leg_duration_seconds: number | null
          id: string
          location_id: string
          notes: string | null
          outcome: string | null
          route_id: string
          stop_order: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          excluded?: boolean
          excluded_reason?: string | null
          google_eta?: string | null
          google_leg_distance_meters?: number | null
          google_leg_duration_seconds?: number | null
          id?: string
          location_id: string
          notes?: string | null
          outcome?: string | null
          route_id: string
          stop_order?: number | null
        }
        Update: {
          created_at?: string
          excluded?: boolean
          excluded_reason?: string | null
          google_eta?: string | null
          google_leg_distance_meters?: number | null
          google_leg_duration_seconds?: number | null
          id?: string
          location_id?: string
          notes?: string | null
          outcome?: string | null
          route_id?: string
          stop_order?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "route_stops_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "business_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "route_stops_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
        ]
      }
      routes: {
        Row: {
          avoid_highways: boolean
          avoid_tolls: boolean
          created_at: string
          created_by: string | null
          departure_time: string | null
          dwell_minutes: number
          end_address: string | null
          google_polyline: string | null
          google_result_expires_at: string | null
          google_result_obtained_at: string | null
          google_total_distance_meters: number | null
          google_total_duration_seconds: number | null
          id: string
          max_stops: number | null
          name: string | null
          settings: NonNullable<Json>
          start_address: string | null
          updated_at: string
          visit_date: string | null
        }
        ComputedFields: never
        Insert: {
          avoid_highways?: boolean
          avoid_tolls?: boolean
          created_at?: string
          created_by?: string | null
          departure_time?: string | null
          dwell_minutes?: number
          end_address?: string | null
          google_polyline?: string | null
          google_result_expires_at?: string | null
          google_result_obtained_at?: string | null
          google_total_distance_meters?: number | null
          google_total_duration_seconds?: number | null
          id?: string
          max_stops?: number | null
          name?: string | null
          settings?: NonNullable<Json>
          start_address?: string | null
          updated_at?: string
          visit_date?: string | null
        }
        Update: {
          avoid_highways?: boolean
          avoid_tolls?: boolean
          created_at?: string
          created_by?: string | null
          departure_time?: string | null
          dwell_minutes?: number
          end_address?: string | null
          google_polyline?: string | null
          google_result_expires_at?: string | null
          google_result_obtained_at?: string | null
          google_total_distance_meters?: number | null
          google_total_duration_seconds?: number | null
          id?: string
          max_stops?: number | null
          name?: string | null
          settings?: NonNullable<Json>
          start_address?: string | null
          updated_at?: string
          visit_date?: string | null
        }
        Relationships: []
      }
      sales_reps: {
        Row: {
          agreement_accepted: boolean | null
          agreement_accepted_at: string | null
          agreement_version: string | null
          created_at: string
          email: string
          id: string
          is_active: boolean
          name: string
          payout_method: string | null
          phone: string | null
          quality_gate_exempt: boolean
          signature_at: string | null
          signature_name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agreement_accepted?: boolean | null
          agreement_accepted_at?: string | null
          agreement_version?: string | null
          created_at?: string
          email: string
          id: string
          is_active?: boolean
          name: string
          payout_method?: string | null
          phone?: string | null
          quality_gate_exempt?: boolean
          signature_at?: string | null
          signature_name?: string | null
          updated_at?: string
        }
        Update: {
          agreement_accepted?: boolean | null
          agreement_accepted_at?: string | null
          agreement_version?: string | null
          created_at?: string
          email?: string
          id?: string
          is_active?: boolean
          name?: string
          payout_method?: string | null
          phone?: string | null
          quality_gate_exempt?: boolean
          signature_at?: string | null
          signature_name?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      sms_campaigns: {
        Row: {
          campaign_type: string | null
          created_at: string
          failure_count: number
          id: string
          location_id: string | null
          message: string
          profile_id: string
          recipient_count: number
          success_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_type?: string | null
          created_at?: string
          failure_count?: number
          id?: string
          location_id?: string | null
          message: string
          profile_id: string
          recipient_count?: number
          success_count?: number
          user_id: string
        }
        Update: {
          campaign_type?: string | null
          created_at?: string
          failure_count?: number
          id?: string
          location_id?: string | null
          message?: string
          profile_id?: string
          recipient_count?: number
          success_count?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sms_campaign_location_profile_fkey"
            columns: ["location_id", "profile_id"]
            isOneToOne: false
            referencedRelation: "profile_locations"
            referencedColumns: ["id", "profile_id"]
          },
          {
            foreignKeyName: "sms_campaigns_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sms_campaigns_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "personal_profiles_public"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_signup_submissions: {
        Row: {
          consent_at: string
          consent_text: string
          created_at: string
          id: string
          marketing_consent_at: string | null
          marketing_consent_text: string | null
          name: string
          phone: string
          source: string
          transactional_consent_at: string | null
          transactional_consent_text: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          consent_at?: string
          consent_text: string
          created_at?: string
          id?: string
          marketing_consent_at?: string | null
          marketing_consent_text?: string | null
          name: string
          phone: string
          source?: string
          transactional_consent_at?: string | null
          transactional_consent_text?: string | null
          user_agent?: string | null
        }
        Update: {
          consent_at?: string
          consent_text?: string
          created_at?: string
          id?: string
          marketing_consent_at?: string | null
          marketing_consent_text?: string | null
          name?: string
          phone?: string
          source?: string
          transactional_consent_at?: string | null
          transactional_consent_text?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      storefront_quotas: {
        Row: {
          day: string
          quota_key: string
          uses: number
        }
        ComputedFields: never
        Insert: {
          day?: string
          quota_key: string
          uses?: number
        }
        Update: {
          day?: string
          quota_key?: string
          uses?: number
        }
        Relationships: []
      }
      subscription_invitations: {
        Row: {
          access_auth_hash: string | null
          access_consumed_at: string | null
          access_delivery_token: string | null
          access_expires_at: string | null
          access_token_hash: string | null
          access_user_id: string | null
          associated_at: string | null
          attempt_id: string | null
          attempt_started_at: string | null
          bound_owner_id: string | null
          checkout_lock_at: string | null
          checkout_lock_id: string | null
          created_at: string
          created_by: string
          expires_at: string
          hub_id: string
          hub_kind: string
          id: string
          intended_email: string
          owner_placeholder: boolean
          paid_at: string | null
          payment_hold_at: string | null
          revoked_at: string | null
          selection: Json | null
          shipping_address: Json | null
          stripe_checkout_session_id: string | null
          stripe_customer_id: string | null
          stripe_livemode: boolean
          stripe_payment_intent_id: string | null
          stripe_subscription_id: string | null
          token_hash: string
          welcome_email_sent_at: string | null
          welcome_email_started_at: string | null
        }
        ComputedFields: never
        Insert: {
          access_auth_hash?: string | null
          access_consumed_at?: string | null
          access_delivery_token?: string | null
          access_expires_at?: string | null
          access_token_hash?: string | null
          access_user_id?: string | null
          associated_at?: string | null
          attempt_id?: string | null
          attempt_started_at?: string | null
          bound_owner_id?: string | null
          checkout_lock_at?: string | null
          checkout_lock_id?: string | null
          created_at?: string
          created_by: string
          expires_at: string
          hub_id: string
          hub_kind: string
          id?: string
          intended_email: string
          owner_placeholder?: boolean
          paid_at?: string | null
          payment_hold_at?: string | null
          revoked_at?: string | null
          selection?: Json | null
          shipping_address?: Json | null
          stripe_checkout_session_id?: string | null
          stripe_customer_id?: string | null
          stripe_livemode: boolean
          stripe_payment_intent_id?: string | null
          stripe_subscription_id?: string | null
          token_hash: string
          welcome_email_sent_at?: string | null
          welcome_email_started_at?: string | null
        }
        Update: {
          access_auth_hash?: string | null
          access_consumed_at?: string | null
          access_delivery_token?: string | null
          access_expires_at?: string | null
          access_token_hash?: string | null
          access_user_id?: string | null
          associated_at?: string | null
          attempt_id?: string | null
          attempt_started_at?: string | null
          bound_owner_id?: string | null
          checkout_lock_at?: string | null
          checkout_lock_id?: string | null
          created_at?: string
          created_by?: string
          expires_at?: string
          hub_id?: string
          hub_kind?: string
          id?: string
          intended_email?: string
          owner_placeholder?: boolean
          paid_at?: string | null
          payment_hold_at?: string | null
          revoked_at?: string | null
          selection?: Json | null
          shipping_address?: Json | null
          stripe_checkout_session_id?: string | null
          stripe_customer_id?: string | null
          stripe_livemode?: boolean
          stripe_payment_intent_id?: string | null
          stripe_subscription_id?: string | null
          token_hash?: string
          welcome_email_sent_at?: string | null
          welcome_email_started_at?: string | null
        }
        Relationships: []
      }
      support_requests: {
        Row: {
          business_name: string
          created_at: string
          description: string | null
          email: string
          id: string
          location: string | null
          name: string
          phone: string | null
          quantity_requested: number | null
          request_details: Json | null
          request_type: string
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          business_name: string
          created_at?: string
          description?: string | null
          email: string
          id?: string
          location?: string | null
          name: string
          phone?: string | null
          quantity_requested?: number | null
          request_details?: Json | null
          request_type: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          business_name?: string
          created_at?: string
          description?: string | null
          email?: string
          id?: string
          location?: string | null
          name?: string
          phone?: string | null
          quantity_requested?: number | null
          request_details?: Json | null
          request_type?: string
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      trial_nurture_log: {
        Row: {
          day_number: number
          error: string | null
          id: string
          restaurant_id: string
          sent_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          day_number: number
          error?: string | null
          id?: string
          restaurant_id: string
          sent_at?: string
          status: string
        }
        Update: {
          day_number?: number
          error?: string | null
          id?: string
          restaurant_id?: string
          sent_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "trial_nurture_log_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurant_public_info"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trial_nurture_log_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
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
      analytics_hits_validated: {
        Row: {
          browser: string | null
          campaign_channel: string | null
          country: string | null
          created_at: string | null
          device_category: string | null
          entry_path: string | null
          event_id: string | null
          event_name: string | null
          hub_id: string | null
          hub_kind: string | null
          id: string | null
          is_new_visitor: boolean | null
          occurred_at: string | null
          os: string | null
          path: string | null
          props: Json | null
          referrer: string | null
          referrer_host: string | null
          region: string | null
          scroll_depth_pct: number | null
          session_id: string | null
          time_on_page_ms: number | null
          traffic_class: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
          visitor_id: string | null
        }
        ComputedFields: never
        Insert: {
          browser?: string | null
          campaign_channel?: string | null
          country?: string | null
          created_at?: string | null
          device_category?: string | null
          entry_path?: string | null
          event_id?: string | null
          event_name?: string | null
          hub_id?: string | null
          hub_kind?: string | null
          id?: string | null
          is_new_visitor?: boolean | null
          occurred_at?: string | null
          os?: string | null
          path?: string | null
          props?: Json | null
          referrer?: string | null
          referrer_host?: string | null
          region?: string | null
          scroll_depth_pct?: number | null
          session_id?: string | null
          time_on_page_ms?: number | null
          traffic_class?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          visitor_id?: string | null
        }
        Update: {
          browser?: string | null
          campaign_channel?: string | null
          country?: string | null
          created_at?: string | null
          device_category?: string | null
          entry_path?: string | null
          event_id?: string | null
          event_name?: string | null
          hub_id?: string | null
          hub_kind?: string | null
          id?: string | null
          is_new_visitor?: boolean | null
          occurred_at?: string | null
          os?: string | null
          path?: string | null
          props?: Json | null
          referrer?: string | null
          referrer_host?: string | null
          region?: string | null
          scroll_depth_pct?: number | null
          session_id?: string | null
          time_on_page_ms?: number | null
          traffic_class?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          visitor_id?: string | null
        }
        Relationships: []
      }
      bookings_public: {
        Row: {
          booking_date: string | null
          created_at: string | null
          product_id: string | null
          start_time: string | null
          status: string | null
          timezone: string | null
        }
        ComputedFields: never
        Insert: {
          booking_date?: string | null
          created_at?: string | null
          product_id?: string | null
          start_time?: string | null
          status?: string | null
          timezone?: string | null
        }
        Update: {
          booking_date?: string | null
          created_at?: string | null
          product_id?: string | null
          start_time?: string | null
          status?: string | null
          timezone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bookings_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "creator_products"
            referencedColumns: ["id"]
          },
        ]
      }
      nfc_cards_public: {
        Row: {
          card_type: string | null
          destination_type: string | null
          destination_value: string | null
          id: string | null
          public_code: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          card_type?: string | null
          destination_type?: string | null
          destination_value?: string | null
          id?: string | null
          public_code?: string | null
          status?: string | null
        }
        Update: {
          card_type?: string | null
          destination_type?: string | null
          destination_value?: string | null
          id?: string | null
          public_code?: string | null
          status?: string | null
        }
        Relationships: []
      }
      personal_profiles_public: {
        Row: {
          background_color: string | null
          bio: string | null
          full_name: string | null
          header_color: string | null
          header_image_url: string | null
          header_type: string | null
          headline: string | null
          id: string | null
          pfp_position: string | null
          plan_type: string | null
          profile_photo_url: string | null
          subscription_status: string | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          background_color?: string | null
          bio?: string | null
          full_name?: string | null
          header_color?: string | null
          header_image_url?: string | null
          header_type?: string | null
          headline?: string | null
          id?: string | null
          pfp_position?: string | null
          plan_type?: string | null
          profile_photo_url?: string | null
          subscription_status?: string | null
          username?: string | null
        }
        Update: {
          background_color?: string | null
          bio?: string | null
          full_name?: string | null
          header_color?: string | null
          header_image_url?: string | null
          header_type?: string | null
          headline?: string | null
          id?: string | null
          pfp_position?: string | null
          plan_type?: string | null
          profile_photo_url?: string | null
          subscription_status?: string | null
          username?: string | null
        }
        Relationships: []
      }
      rep_payout_display: {
        Row: {
          account_last4: string | null
          bank_name: string | null
          created_at: string | null
          id: string | null
          payee_name: string | null
          payee_type: string | null
          rep_user_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          account_last4?: string | null
          bank_name?: string | null
          created_at?: string | null
          id?: string | null
          payee_name?: string | null
          payee_type?: string | null
          rep_user_id?: string | null
          updated_at?: string | null
        }
        Update: {
          account_last4?: string | null
          bank_name?: string | null
          created_at?: string | null
          id?: string | null
          payee_name?: string | null
          payee_type?: string | null
          rep_user_id?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      rep_tax_status: {
        Row: {
          created_at: string | null
          rejection_note: string | null
          rep_user_id: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          rejection_note?: never
          rep_user_id?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          rejection_note?: never
          rep_user_id?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      restaurant_public_info: {
        Row: {
          avm_negative_label: string | null
          avm_positive_label: string | null
          avm_question_subtitle: string | null
          avm_question_title: string | null
          background_theme_style: string | null
          business_phone: string | null
          custom_background_url: string | null
          custom_slug: string | null
          directions_url: string | null
          expires_at: string | null
          google_review_url: string | null
          header_subtitle: string | null
          header_title: string | null
          hub_background_style: string | null
          id: string | null
          instagram_url: string | null
          is_approved: boolean | null
          logo_url: string | null
          menu_title: string | null
          phone: string | null
          primary_color: string | null
          restaurant_name: string | null
          secondary_color: string | null
          type: string | null
          yelp_review_url: string | null
        }
        ComputedFields: never
        Insert: {
          avm_negative_label?: string | null
          avm_positive_label?: string | null
          avm_question_subtitle?: string | null
          avm_question_title?: string | null
          background_theme_style?: string | null
          business_phone?: string | null
          custom_background_url?: string | null
          custom_slug?: string | null
          directions_url?: string | null
          expires_at?: string | null
          google_review_url?: string | null
          header_subtitle?: string | null
          header_title?: string | null
          hub_background_style?: string | null
          id?: string | null
          instagram_url?: string | null
          is_approved?: boolean | null
          logo_url?: string | null
          menu_title?: string | null
          phone?: string | null
          primary_color?: string | null
          restaurant_name?: string | null
          secondary_color?: string | null
          type?: string | null
          yelp_review_url?: string | null
        }
        Update: {
          avm_negative_label?: string | null
          avm_positive_label?: string | null
          avm_question_subtitle?: string | null
          avm_question_title?: string | null
          background_theme_style?: string | null
          business_phone?: string | null
          custom_background_url?: string | null
          custom_slug?: string | null
          directions_url?: string | null
          expires_at?: string | null
          google_review_url?: string | null
          header_subtitle?: string | null
          header_title?: string | null
          hub_background_style?: string | null
          id?: string | null
          instagram_url?: string | null
          is_approved?: boolean | null
          logo_url?: string | null
          menu_title?: string | null
          phone?: string | null
          primary_color?: string | null
          restaurant_name?: string | null
          secondary_color?: string | null
          type?: string | null
          yelp_review_url?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      admin_account_engagement: {
        Args: { _since?: string }
        Returns: {
          contact_saves: number
          hub_id: string
          kind: string
          last_active_at: string
          link_clicks: number
          taps: number
        }[]
      }
      admin_activate_card: {
        Args: { _card_public_code: string; _profile_id: string }
        Returns: Json
      }
      admin_card_club_decide: {
        Args: { _approve: boolean; _reason?: string; _redemption_id: string }
        Returns: Json
      }
      admin_card_club_override: {
        Args: { _membership_id: string; _reason: string; _status: string }
        Returns: undefined
      }
      admin_engagement_daily: {
        Args: { _days?: number; _tz?: string }
        Returns: {
          clicks: number
          contact_saves: number
          day: string
          taps: number
        }[]
      }
      admin_extend_trial: {
        Args: { _days: number; _profile_id: string; _reason: string }
        Returns: undefined
      }
      admin_gift_unbilled_hub: {
        Args: { _id: string; _kind: string }
        Returns: undefined
      }
      admin_notification_recipients: {
        Args: { _audience: string }
        Returns: string[]
      }
      admin_save_announcement: {
        Args: {
          _audience: string
          _body: string
          _cta_label: string
          _cta_path: string
          _id: string
          _kind: string
          _title: string
        }
        Returns: Json
      }
      admin_send_announcement: {
        Args: { _id: string; _updated_at: string }
        Returns: number
      }
      admin_set_print_status: {
        Args: { _notes: string; _profile_id: string; _status: string }
        Returns: undefined
      }
      admin_set_redemption_progress: {
        Args: { _redemption_id: string; _status: string; _tracking?: string }
        Returns: undefined
      }
      admin_set_setup_status: {
        Args: { _session_id: string; _status: string }
        Returns: undefined
      }
      admin_swap_hub_slug: {
        Args: { _personal_id: string; _restaurant_id: string }
        Returns: string
      }
      admin_workspace_hubs: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_workspace_insights: { Args: { _days?: number }; Returns: Json }
      affiliate_profile_attribution_is_valid: {
        Args: { _code: string; _profile_id: string }
        Returns: boolean
      }
      affiliate_referral_is_valid: {
        Args: { _affiliate_id: string; _profile_id: string }
        Returns: boolean
      }
      associate_subscription_invitation: {
        Args: { _email: string; _id: string; _user: string }
        Returns: Json
      }
      audit_location_coverage_admin: {
        Args: Record<PropertyKey, never>
        Returns: {
          duplicates: number
          inserted: number
          state_changed: number
        }[]
      }
      award_demo_commission: {
        Args: { _personal_profile_id: string }
        Returns: Json
      }
      build_google_review_url: { Args: { place_id: string }; Returns: string }
      can_manage_profile_locations: {
        Args: { p_profile_id: string }
        Returns: boolean
      }
      canonical_analytics_report: {
        Args: {
          _cursor_at?: string
          _cursor_id?: string
          _days?: number
          _event?: string
          _hub?: string
          _kind?: string
          _page?: number
          _search?: string
          _since?: string
          _until?: string
        }
        Returns: Json
      }
      card_club_entitlement: {
        Args: { _membership_id: string }
        Returns: {
          eligible: boolean
          next_eligible_at: string
          period_start: string
          quantity: number
          reason: string
        }[]
      }
      card_club_redeem: {
        Args: {
          _address: Json
          _design_note: string
          _idempotency_key: string
          _membership_id: string
        }
        Returns: Json
      }
      claim_profile_hub_notification: {
        Args: { p_message_id: string; p_transport_ready: boolean }
        Returns: Json
      }
      claim_stripe_event: {
        Args: { p_event_id: string; p_event_type: string }
        Returns: {
          claimed: boolean
          claimed_at: string
          existing_status: string
        }[]
      }
      cleanup_expired_archives: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      complete_managed_review_code: {
        Args: {
          p_challenge_id: string
          p_code_hash: string
          p_profile_id: string
          p_token_hash: string
          p_verification_id: string
          p_verify_sid: string
        }
        Returns: Json
      }
      create_profile_review_challenge: {
        Args: {
          p_challenge_id: string
          p_code_hash: string
          p_otp_consent: boolean
          p_otp_consent_version: number
          p_phone: string
          p_profile_id: string
          p_user_agent: string
        }
        Returns: undefined
      }
      create_profile_review_challenge_before_hub: {
        Args: {
          p_challenge_id: string
          p_code_hash: string
          p_otp_consent: boolean
          p_otp_consent_version: number
          p_phone: string
          p_profile_id: string
          p_user_agent: string
        }
        Returns: undefined
      }
      creator_booking_is_public: {
        Args: { _profile_id: string }
        Returns: boolean
      }
      current_user_email: { Args: Record<PropertyKey, never>; Returns: string }
      customer_read_notification: { Args: { _id: string }; Returns: undefined }
      expire_analytics_ip_hashes: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fulfill_creator_booking: {
        Args: {
          _amount: number
          _booking_id: string
          _buyer_email: string
          _currency: string
          _product_id: string
          _reservation_key: string
          _session_id: string
        }
        Returns: Json
      }
      fulfill_hub_payment: {
        Args: {
          _billing_email: string
          _customer_id: string
          _profile_id: string
          _request_version: string
          _session_id: string
          _subscription_id: string
        }
        Returns: Json
      }
      fulfill_subscription_invitation: {
        Args: {
          _club_item: string
          _club_price: string
          _customer: string
          _id: string
          _paid_at: string
          _payment: string
          _session: string
          _shipping: Json
          _subscription: string
        }
        Returns: Json
      }
      get_auth_user_by_email: {
        Args: { lookup_email: string }
        Returns: {
          email: string
          id: string
        }[]
      }
      get_claim_summary: {
        Args: { _id?: string; _slug?: string }
        Returns: {
          contact_name: string
          display_name: string
          email: string
          has_card_addon: boolean
          header_image_url: string
          id: string
          plan_type: string
          profile_photo_url: string
          review_clicks: number
          subscription_status: string
          taps: number
          trial_ends_at: string
          username: string
          vip_numbers: number
        }[]
      }
      get_founding_count: { Args: Record<PropertyKey, never>; Returns: number }
      get_hub_health: {
        Args: Record<PropertyKey, never>
        Returns: {
          expected_status: string
          expires_at: string
          is_approved: boolean
          kind: string
          owner_label: string
          slug: string
          subscription_status: string
        }[]
      }
      get_hub_payment_offer: { Args: { _slug: string }; Returns: Json }
      get_hub_slug_redirect: { Args: { _slug: string }; Returns: string }
      get_profile_customer_inbox: {
        Args: { p_offset?: number; p_profile_id: string; p_thread_id?: string }
        Returns: Json
      }
      get_profile_customer_inbox_sms: {
        Args: { p_offset?: number; p_profile_id: string; p_thread_id?: string }
        Returns: Json
      }
      get_profile_location_sms_recipients: {
        Args: {
          p_campaign_type: string
          p_location_id?: string
          p_profile_id: string
        }
        Returns: {
          capture_id: string
          phone: string
        }[]
      }
      get_profile_location_sms_recipients_before_hub: {
        Args: {
          p_campaign_type: string
          p_location_id?: string
          p_profile_id: string
        }
        Returns: {
          capture_id: string
          phone: string
        }[]
      }
      get_profile_review_config: {
        Args: { p_profile_id: string }
        Returns: Json
      }
      get_profile_review_config_before_hub: {
        Args: { p_profile_id: string }
        Returns: Json
      }
      get_profile_review_config_without_inbox: {
        Args: { p_profile_id: string }
        Returns: Json
      }
      get_profile_review_delivery_settings: {
        Args: { p_profile_id: string }
        Returns: Json
      }
      get_profile_review_session: {
        Args: { p_profile_id: string; p_token_hash: string }
        Returns: Json
      }
      get_profile_review_session_before_hub: {
        Args: { p_profile_id: string; p_token_hash: string }
        Returns: Json
      }
      get_profile_review_verify_settings: {
        Args: { p_profile_id: string }
        Returns: Json
      }
      get_profile_sms_dashboard: {
        Args: { p_profile_id: string }
        Returns: Json
      }
      get_profile_sms_dashboard_before_hub: {
        Args: { p_profile_id: string }
        Returns: Json
      }
      get_public_booking_slots: {
        Args: { _from: string; _product_id: string; _to: string }
        Returns: {
          booking_date: string
          created_at: string
          ends_at: string
          reserved_until: string
          start_time: string
          starts_at: string
          status: string
        }[]
      }
      get_public_creator_products: {
        Args: { _creator_id: string }
        Returns: {
          booking_url: string
          cover_image_url: string
          created_at: string
          creator_id: string
          description: string
          duration_minutes: number
          id: string
          image_urls: string[]
          is_active: boolean
          long_description: string
          price_cents: number
          product_type: string
          title: string
          updated_at: string
        }[]
      }
      get_public_personal_profile: {
        Args: { _slug: string }
        Returns: {
          background_color: string
          banner_aspect: string
          banner_fit: string
          banner_image_url: string
          bg_style: string
          bio: string
          button_theme: string
          buttons_only: boolean
          contact_address: string
          contact_button_label: string
          contact_company: string
          contact_display_style: string
          contact_email: string
          contact_enabled: boolean
          contact_name: string
          contact_phone: string
          contact_photo_url: string
          contact_title: string
          contact_website: string
          created_by_rep_id: string
          founding_number: number
          full_name: string
          header_color: string
          header_image_url: string
          header_type: string
          headline: string
          id: string
          is_approved: boolean
          is_founding_user: boolean
          logo_bg_color: string
          logo_scale: string
          pfp_position: string
          plan_type: string
          profile_photo_url: string
          show_founding_badge: boolean
          show_shop_section: boolean
          show_username: boolean
          subscription_status: string
          text_color: string
          user_id: string
          username: string
          vibe_id: string
        }[]
      }
      get_public_personal_profile_status: {
        Args: { _slug: string }
        Returns: {
          background_color: string
          bg_style: string
          bio: string
          button_theme: string
          full_name: string
          header_image_url: string
          headline: string
          id: string
          is_approved: boolean
          pfp_position: string
          plan_type: string
          profile_photo_url: string
          subscription_status: string
          text_color: string
          username: string
        }[]
      }
      get_public_personal_showcase: {
        Args: { _limit?: number }
        Returns: {
          background_color: string
          full_name: string
          header_color: string
          header_type: string
          headline: string
          id: string
          plan_type: string
          profile_photo_url: string
          username: string
        }[]
      }
      get_public_profile_locations: {
        Args: { p_profile_id: string }
        Returns: Json
      }
      get_public_profile_reviews: {
        Args: { p_limit?: number; p_offset?: number; p_profile_id: string }
        Returns: Json
      }
      get_public_profile_sms_program: {
        Args: { p_profile_id: string }
        Returns: Json
      }
      get_public_restaurant_hub: {
        Args: { _id?: string; _slug?: string }
        Returns: {
          avm_negative_label: string
          avm_positive_label: string
          avm_question_subtitle: string
          avm_question_title: string
          background_theme_style: string
          business_phone: string
          custom_background_url: string
          custom_slug: string
          directions_url: string
          expires_at: string
          google_review_url: string
          header_subtitle: string
          header_title: string
          hub_background_style: string
          id: string
          instagram_url: string
          is_approved: boolean
          logo_url: string
          menu_title: string
          phone: string
          primary_color: string
          restaurant_name: string
          secondary_color: string
          type: string
          yelp_review_url: string
        }[]
      }
      get_public_restaurant_hub_status: {
        Args: { _id?: string; _slug?: string }
        Returns: {
          custom_slug: string
          id: string
          is_approved: boolean
          payment_state: string
          restaurant_name: string
          subscription_status: string
        }[]
      }
      get_public_restaurant_menu: {
        Args: { _restaurant_id: string }
        Returns: {
          id: string
          items: Json
          name: string
          restaurant_id: string
          sort_order: number
        }[]
      }
      get_signup_dropoff_stats: { Args: { days_back?: number }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      historical_analytics_report: {
        Args: {
          _cursor_at?: string
          _cursor_id?: string
          _days?: number
          _event?: string
          _hub?: string
          _kind?: string
          _page?: number
          _search?: string
          _since?: string
          _until?: string
        }
        Returns: Json
      }
      hold_hub_payment_by_subscription: {
        Args: { _event_id: string; _reason: string; _subscription_id: string }
        Returns: boolean
      }
      hub_access_allowed: {
        Args: {
          _approved: boolean
          _created: string
          _payment: string
          _status: string
          _subscription: string
          _trial_end: string
        }
        Returns: boolean
      }
      hub_analytics_summary: {
        Args: { _hub_id: string; _since?: string; _until?: string }
        Returns: {
          event_name: string
          events: number
          sessions: number
          visitors: number
        }[]
      }
      hub_slug_is_reserved: { Args: { _slug: string }; Returns: boolean }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_affiliate: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_clean_greeting: { Args: { input: string }; Returns: boolean }
      is_google_review_url_valid: { Args: { url: string }; Returns: boolean }
      is_sales_rep: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_test_account: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_username_available: {
        Args: { check_username: string }
        Returns: boolean
      }
      issue_account_otp: {
        Args: { _code_hash: string; _email: string }
        Returns: string
      }
      legacy_allowance_status: {
        Args: { _key: string; _since: string }
        Returns: {
          allowance: number
          used: number
        }[]
      }
      lock_payment_reversal_binding: {
        Args: { _payment_intent_id: string; _subscription_id: string }
        Returns: undefined
      }
      mark_managed_review_code_sent: {
        Args: {
          p_account_sid: string
          p_challenge_id: string
          p_profile_id: string
          p_service_sid: string
          p_verify_sid: string
        }
        Returns: boolean
      }
      mark_profile_customer_sms_thread_read: {
        Args: { p_profile_id: string; p_thread_id: string }
        Returns: undefined
      }
      mark_profile_customer_thread_read: {
        Args: { p_profile_id: string; p_thread_id: string }
        Returns: undefined
      }
      mark_profile_review_code_sent: {
        Args: { p_challenge_id: string; p_profile_id: string }
        Returns: boolean
      }
      payment_reversal_reason: {
        Args: {
          _mode: string
          _payment_intent_id: string
          _subscription_id: string
        }
        Returns: string
      }
      personal_card_hub_destination: {
        Args: { _order_id: string }
        Returns: string
      }
      personal_profile_is_active: {
        Args: { _profile_id: string }
        Returns: boolean
      }
      prepare_profile_review_code_check: {
        Args: {
          p_challenge_id: string
          p_code_hash: string
          p_profile_id: string
          p_token_hash: string
          p_verification_id: string
        }
        Returns: Json
      }
      profile_customer_send_allowed: {
        Args: { p_message_id: string; p_sender_number: string }
        Returns: boolean
      }
      profile_customer_sender_ready: {
        Args: { p_profile_id: string }
        Returns: boolean
      }
      profile_has_active_card: { Args: { _user_id: string }; Returns: boolean }
      profile_hub_chat_enabled: {
        Args: { p_profile_id: string }
        Returns: boolean
      }
      profile_hub_contact_text: {
        Args: { p_profile_id: string }
        Returns: string
      }
      profile_hub_customer_action: {
        Args: {
          p_action: string
          p_body?: string
          p_consent_version?: number
          p_notify?: boolean
          p_profile_id: string
          p_request_id?: string
          p_token_hash: string
          p_user_agent?: string
        }
        Returns: Json
      }
      profile_hub_notification_allowed: {
        Args: { p_message_id: string }
        Returns: boolean
      }
      profile_hub_only_contact_text: {
        Args: { p_profile_id: string }
        Returns: string
      }
      profile_hub_reply_alert_disclosure: {
        Args: { p_profile_id: string }
        Returns: string
      }
      profile_location_sms_recipient_allowed: {
        Args: {
          p_campaign_type: string
          p_location_id: string
          p_phone: string
          p_profile_id: string
          p_sender_number: string
        }
        Returns: boolean
      }
      profile_review_contact_text: {
        Args: { p_profile_id: string }
        Returns: string
      }
      profile_review_otp_allowed: {
        Args: { p_phone: string }
        Returns: boolean
      }
      profile_reviews_enabled: {
        Args: { p_profile_id: string }
        Returns: boolean
      }
      profile_sms_consent_text: {
        Args: { p_profile_id: string; p_topic: string }
        Returns: string
      }
      profile_sms_consent_text_before_hub: {
        Args: { p_profile_id: string; p_topic: string }
        Returns: string
      }
      receive_profile_customer_message: {
        Args: {
          p_body: string
          p_event: string
          p_phone: string
          p_sender_number: string
          p_sid: string
        }
        Returns: boolean
      }
      recompute_closer_pool: {
        Args: { _period_label: string; _rep_id: string }
        Returns: undefined
      }
      record_email_delivery: {
        Args: {
          _event_id: string
          _occurred_at: string
          _resend_id: string
          _status: string
        }
        Returns: undefined
      }
      record_payment_reversal: {
        Args: {
          _mode: string
          _payment_intent_id: string
          _reason?: string
          _subscription_id?: string
        }
        Returns: Json
      }
      record_personal_capture: {
        Args: {
          p_email: string
          p_marketing_consent: boolean
          p_marketing_text: string
          p_message: string
          p_name: string
          p_phone: string
          p_profile_id: string
          p_transactional_consent: boolean
          p_transactional_text: string
          p_user_agent: string
        }
        Returns: string
      }
      record_profile_location_sms_opt_in: {
        Args: {
          p_consent_version: number
          p_location_id: string
          p_name: string
          p_ordering_consent: boolean
          p_phone: string
          p_profile_id: string
          p_restock_consent: boolean
          p_user_agent: string
        }
        Returns: string
      }
      record_profile_review_offers_opt_in: {
        Args: {
          p_consent_version: number
          p_phone: string
          p_profile_id: string
          p_review_id: string
          p_user_agent: string
        }
        Returns: string
      }
      record_sms_optin: {
        Args: {
          p_consent_text: string
          p_marketing_consent: boolean
          p_marketing_consent_text: string
          p_name: string
          p_phone: string
          p_restaurant_id: string
          p_source: string
          p_transactional_consent: boolean
          p_transactional_consent_text: string
          p_user_agent: string
        }
        Returns: undefined
      }
      redeem_free_promo_token: {
        Args: { p_restaurant_id: string; p_token_id: string; p_user_id: string }
        Returns: boolean
      }
      require_hub_payment: {
        Args: {
          _end_gift?: boolean
          _profile_id: string
          _requested_by: string
        }
        Returns: string
      }
      reserve_creator_booking: {
        Args: {
          _booking_date: string
          _buyer_email: string
          _product_id: string
          _request_key: string
          _start_time: string
          _timezone: string
        }
        Returns: Json
      }
      reserve_legacy_allowance: {
        Args: {
          _idempotency_key: string
          _key: string
          _quantity: number
          _source_id: string
          _source_kind: string
        }
        Returns: {
          allowance: number
          claim_id: string
          ok: boolean
          reason: string
          used: number
        }[]
      }
      reserve_legacy_card_addon: {
        Args: {
          _owner_id: string
          _profile_id: string
          _quantity: number
          _request_key: string
          _shipping: Json
          _stripe_customer_id: string
          _stripe_invoice_id: string
          _stripe_payment_intent_id: string
          _stripe_subscription_id: string
        }
        Returns: Json
      }
      reserve_profile_customer_reply: {
        Args: {
          p_body: string
          p_profile_id: string
          p_request_id: string
          p_thread_id: string
        }
        Returns: Json
      }
      reserve_profile_customer_sms_reply: {
        Args: {
          p_body: string
          p_profile_id: string
          p_request_id: string
          p_thread_id: string
        }
        Returns: Json
      }
      reserve_promo_token: {
        Args: { p_hold_minutes?: number; p_token_id: string; p_user_id: string }
        Returns: boolean
      }
      restaurant_is_active: {
        Args: { _restaurant_id: string }
        Returns: boolean
      }
      revoke_legacy_shared_sms: { Args: { p_phone: string }; Returns: Json }
      revoke_profile_location_sms: {
        Args: { p_phone: string; p_sender_number: string }
        Returns: boolean
      }
      rpt_admin_hub_table: {
        Args: { _caller_user_id: string; _since: string; _until: string }
        Returns: {
          bot_events: number
          conversion_events: number
          cta_events: number
          hub_id: string
          hub_kind: string
          internal_events: number
          known_returning_visitors: number
          raw_events: number
          validated_events: number
          validated_page_views: number
          verified_sessions: number
        }[]
      }
      rpt_admin_overview: {
        Args: { _caller_user_id: string; _since: string; _until: string }
        Returns: {
          bot_events: number
          conversion_events: number
          cta_events: number
          internal_events: number
          known_returning_visitors: number
          raw_events: number
          validated_events: number
          validated_page_views: number
          verified_sessions: number
        }[]
      }
      rpt_hub_analytics_summary: {
        Args: {
          _caller_user_id: string
          _hub_id: string
          _since: string
          _until: string
        }
        Returns: {
          event_name: string
          events: number
          sessions: number
          visitors: number
        }[]
      }
      rpt_hub_sources: {
        Args: {
          _caller_user_id: string
          _hub_id: string
          _since: string
          _until: string
        }
        Returns: {
          channel: string
          events: number
          sessions: number
          source: string
        }[]
      }
      save_verified_profile_review: {
        Args: {
          p_comment: string
          p_consent_version: number
          p_marketing_consent: boolean
          p_profile_id: string
          p_rating: number
          p_request_hash: string
          p_submission_id: string
          p_token_hash: string
          p_user_agent: string
        }
        Returns: Json
      }
      save_verified_profile_review_with_contact: {
        Args: {
          p_comment: string
          p_consent_version: number
          p_contact_consent: boolean
          p_contact_version: number
          p_marketing_consent: boolean
          p_profile_id: string
          p_rating: number
          p_request_hash: string
          p_submission_id: string
          p_token_hash: string
          p_user_agent: string
        }
        Returns: Json
      }
      save_verified_profile_review_with_sms_contact: {
        Args: {
          p_comment: string
          p_consent_version: number
          p_contact_consent: boolean
          p_contact_version: number
          p_marketing_consent: boolean
          p_profile_id: string
          p_rating: number
          p_request_hash: string
          p_submission_id: string
          p_token_hash: string
          p_user_agent: string
        }
        Returns: Json
      }
      set_profile_platform_sms_stop: {
        Args: { p_phone: string; p_stop: boolean }
        Returns: undefined
      }
      storefront_take_quota: {
        Args: { _key: string; _limit: number }
        Returns: number
      }
      submit_profile_review: {
        Args: {
          p_comment: string
          p_profile_id: string
          p_rating: number
          p_submission_id: string
          p_visitor_id: string
        }
        Returns: string
      }
      suppress_profile_review_otp: {
        Args: { p_phone: string }
        Returns: undefined
      }
      sync_business_locations_admin: {
        Args: Record<PropertyKey, never>
        Returns: {
          inserted: number
          updated: number
        }[]
      }
      update_profile_customer_delivery: {
        Args: {
          p_phone: string
          p_sender_number: string
          p_sid: string
          p_status: string
        }
        Returns: boolean
      }
      update_profile_hub_notification_delivery: {
        Args: { p_phone: string; p_sid: string; p_status: string }
        Returns: boolean
      }
      update_profile_sms_program: {
        Args: {
          p_brand_name: string
          p_frequency_text: string
          p_privacy_url: string
          p_profile_id: string
          p_terms_url: string
        }
        Returns: undefined
      }
      verify_account_otp: {
        Args: { _code_hash: string; _consume?: boolean; _email: string }
        Returns: boolean
      }
      verify_profile_review_challenge: {
        Args: {
          p_challenge_id: string
          p_code_hash: string
          p_profile_id: string
          p_token_hash: string
          p_verification_id: string
        }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "user" | "sales_rep" | "affiliate"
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
      app_role: ["admin", "user", "sales_rep", "affiliate"],
    },
  },
} as const
