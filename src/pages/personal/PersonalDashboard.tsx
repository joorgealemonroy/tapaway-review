import CustomerNotifications from "@/components/dashboard/CustomerNotifications";
import { CustomerGuide } from "@/components/dashboard/customer/CustomerGuide";
import "@/components/dashboard/customer/customer.css";
import { PersonalHubGuide } from "@/components/personal/PersonalHubGuide";
import { useState, useEffect, useRef, memo, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { 
  Link2, 
  BarChart3,
  LogOut,
  Camera,
  Loader2,
  Eye,
  Copy,
  Check,
  Palette,
  Mail,
  Sparkles,
  Star,
  Users,
  ArrowLeftRight,
  CreditCard,
  MessageSquare,
  AlertTriangle,
  RefreshCw,
  LayoutDashboard,
  MapPin,
} from "lucide-react";
import { ImageCropper } from "@/components/personal/ImageCropper";
import { DashboardUnifiedContent, DashboardUnifiedContentHandle, UnifiedContentSnapshot } from "@/components/personal/DashboardUnifiedContent";
import { DashboardDesignTab } from "@/components/personal/DashboardDesignTab";
import { DashboardHeroEditor, DashboardHeroEditorHandle, HeroSnapshot } from "@/components/personal/DashboardHeroEditor";

import { ProfilePreviewPanel } from "@/components/personal/ProfilePreviewPanel";
import { AutosaveStatusBar, AutosaveStatus } from "@/components/personal/AutosaveStatusBar";
import { invalidateProfileCache } from "@/hooks/useProfileCache";
import { compressImage } from "@/lib/imageOptimization";
import EmailLeadsTab from "@/components/personal/EmailLeadsTab";
import SmsMarketingTab from "@/components/personal/SmsMarketingTab";
import LocationSmsMarketingTab from "@/components/personal/LocationSmsMarketingTab";
import DashboardLocationsTab from "@/components/personal/DashboardLocationsTab";
import { isManagedLocationsBlock, isPickupLocationsBlock, pickupLocationsLimit } from "@/lib/profileLocations";
import { AdvancedAnalyticsTab } from "@/components/personal/AdvancedAnalyticsTab";
import { DashboardContactCard } from "@/components/personal/DashboardContactCard";
import { PersonalBillingTab } from "@/components/personal/PersonalBillingTab";
import { CardsTab } from "@/components/personal/CardsTab";
import { CardClubWelcomeOffer, PENDING_CARD_CLUB_KEY } from "@/components/personal/CardClubWelcomeOffer";

import { WelcomeCoachMarks } from "@/components/personal/WelcomeCoachMarks";
import { ConfettiEffect } from "@/components/personal/ConfettiEffect";
import { useAffiliateAccess } from "@/hooks/useAffiliateAccess";
import { useSalesRep } from "@/hooks/useSalesRep";
import { cn } from "@/lib/utils";
import { ActivationWelcomeCard } from "@/components/personal/ActivationWelcomeCard";
import { DashboardOverview } from "@/components/personal/DashboardOverview";
import { MobileBottomNav } from "@/components/personal/MobileBottomNav";
import { LegalFooter } from "@/components/compliance/LegalFooter";

import { AdminViewBanner } from "@/components/admin/AdminViewBanner";


interface PersonalProfile {
  onboarding_source?: string | null;
  id: string;
  user_id: string;
  username: string;
  full_name: string;
  email: string;
  profile_photo_url: string | null;
  header_type: string;
  header_color: string | null;
  header_image_url: string | null;
  background_color: string | null;
  pfp_position: string;
  headline: string | null;
  bio: string | null;
  card_confirmed: boolean | null;
  card_confirmed_at: string | null;
  card_front_headline: string | null;
  card_back_text: string | null;
  plan_type: string | null;
  subscription_status: string | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  // Contact card fields
  contact_enabled: boolean | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_photo_url: string | null;
  contact_phone: string | null;
  contact_company: string | null;
  contact_title: string | null;
  contact_address: string | null;
  contact_website: string | null;
  contact_display_style?: string | null;
  contact_button_label?: string | null;
  // Premium feature
  banner_image_url: string | null;
  banner_fit: string | null;
  banner_aspect: string | null;
  logo_scale: string | null;
  logo_bg_color: string | null;

  banner_original_url: string | null;
  // Affiliate referral
  referred_by: string | null;
  trial_ends_at: string | null;
  stripe_billing_email: string | null;
  // Founding creator
  is_founding_user?: boolean;
  founding_number?: number | null;
  show_founding_badge?: boolean;
  show_username?: boolean;
  buttons_only?: boolean | null;
  has_card_addon?: boolean;
  // Rep-demo fields
  sales_rep_id?: string | null;
  is_approved?: boolean | null;
  pipeline_status?: string | null;
  submitted_for_review_at?: string | null;
  review_note?: string | null;
  review_note_at?: string | null;
  rep_note?: string | null;
  rep_note_at?: string | null;
}

interface DbPersonalLink {
  id: string;
  link_type: string;
  label: string;
  url: string;
  sort_order: number;
  pill_color: string | null;
  is_active: boolean | null;
  is_featured: boolean | null;
  display_style?: string | null;
}

interface PersonalBlock {
  id: string;
  block_type: string;
  content: unknown;
  sort_order: number;
  alignment: string | null;
  is_active?: boolean | null;
}



const PersonalDashboard = () => {
  const navigate = useNavigate();
  const { isAffiliate } = useAffiliateAccess();
  const { isSalesRep } = useSalesRep();
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<PersonalProfile | null>(null);
  const [allProfiles, setAllProfiles] = useState<PersonalProfile[]>([]);
  const [links, setLinks] = useState<DbPersonalLink[]>([]);
  const [blocks, setBlocks] = useState<PersonalBlock[]>([]);
  const hasManagedLocations = blocks.some(isManagedLocationsBlock);
  const pickupLocationsBlock = blocks.find(isPickupLocationsBlock);
  const hasPickupLocations = !!pickupLocationsBlock;
  const pickupLimit = pickupLocationsLimit((pickupLocationsBlock?.content ?? {}) as Record<string, unknown>);
  const [copied, setCopied] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [cropperOpen, setCropperOpen] = useState(false);
  const [rawImageUrl, setRawImageUrl] = useState<string | null>(null);
  const [hasPendingChanges, setHasPendingChanges] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const unifiedContentRef = useRef<DashboardUnifiedContentHandle>(null);
  const heroEditorRef = useRef<DashboardHeroEditorHandle>(null);
  const [heroHasPending, setHeroHasPending] = useState(false);

  // Autosave state
  const [autosaveStatus, setAutosaveStatus] = useState<AutosaveStatus>("idle");
  const editTickRef = useRef(0);
  const [editTick, setEditTick] = useState(0);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingRef = useRef(false);
  const pendingReflushRef = useRef(false);
  const lastSavedSnapshotRef = useRef<{ hero: HeroSnapshot | null; content: UnifiedContentSnapshot | null }>({ hero: null, content: null });
  const undoTargetRef = useRef<{ hero: HeroSnapshot | null; content: UnifiedContentSnapshot | null } | null>(null);
  const savedBadgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [upgrading, setUpgrading] = useState(false);
  const [showWelcomeTutorial, setShowWelcomeTutorial] = useState(false);
  const [showCardClubOffer, setShowCardClubOffer] = useState(false);
  const pickupWorkspace = profile?.id === "45f38528-6c08-4d86-a095-54e1cdef73d9" && hasPickupLocations;
  const [localTab, setLocalTab] = useState(() => searchParams.get("tab") || "overview");
  const activeTab = pickupWorkspace ? searchParams.get("tab") || "overview" : localTab;
  const setActiveTab = (tab: string) => {
    setLocalTab(tab);
    if (pickupWorkspace && tab !== activeTab) {
      const next = new URLSearchParams(searchParams);
      next.set("tab", tab);
      setSearchParams(next);
    }
  };
  // Set by the /claim success page so the welcome card only shows right after activation.
  const [justClaimed] = useState(() => {
    try {
      return localStorage.getItem("tapaway_just_claimed") === "1";
    } catch {
      return false;
    }
  });
  const [coachHighlight, setCoachHighlight] = useState<string | null>(null);
  const welcomeParamRef = useRef<boolean>(false);
  const [showConfetti, setShowConfetti] = useState(false);

  // Admin impersonation mode
  const adminViewId = searchParams.get("admin_view_personal") || searchParams.get("admin_view");
  const requestedProfileId = searchParams.get("profile_id");
  const [isAdminView, setIsAdminView] = useState(false);
  const ownerDashboardView = isAdminView && searchParams.get("view") === "owner";
  const [adminViewName, setAdminViewName] = useState("");
  const switchTargetParams = (id: string) => {
    const next = new URLSearchParams(isAdminView ? { admin_view_personal: id } : { profile_id: id });
    if (ownerDashboardView) next.set("view", "owner");
    return next;
  };
  // Why the profile couldn't be loaded. Surfaced instead of a blank screen.
  const [loadError, setLoadError] = useState<string | null>(null);
  // Optional note a rep can attach when submitting a demo for admin review.
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitNote, setSubmitNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Refs so loadData doesn't need to be re-created (and thus re-run) whenever
  // unrelated URL params (tab=, welcome=, upgrade=) change.
  const hasLoadedRef = useRef(false);
  const profileRef = useRef<PersonalProfile | null>(null);
  const searchParamsRef = useRef(searchParams);
  useEffect(() => { searchParamsRef.current = searchParams; }, [searchParams]);
  useEffect(() => { profileRef.current = profile; }, [profile]);

  // Load profile data - always fresh from DB, never cached
  // Accepts explicit params so callers that just changed the URL (profile
  // switching) don't read stale values from the ref before it syncs.
  const loadData = useCallback(async (paramsOverride?: URLSearchParams) => {
    const sp = paramsOverride ?? searchParamsRef.current;
    const adminViewIdLocal = sp.get("admin_view_personal") || sp.get("admin_view");
    const requestedProfileIdLocal = sp.get("profile_id");
    try {
      setLoadError(null);


      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        // Not authenticated - redirect to auth page, NOT signup
        navigate("/auth?redirect=" + encodeURIComponent("/dashboard" + window.location.search), { replace: true });
        return;
      }

      // Admin never gets bound to a personal profile at /dashboard.
      // If admin lands here without an explicit impersonation target, send them
      // to the account picker. If they arrived via a legacy ?profile_id=..., rewrite
      // it to ?admin_view_personal=... so the impersonation branch owns the session.
      if (!adminViewIdLocal) {
        const { data: isAdminEarly } = await supabase.rpc("is_admin");
        if (isAdminEarly) {
          const legacyProfileId = requestedProfileIdLocal;
          if (legacyProfileId) {
            navigate(`/dashboard?admin_view_personal=${legacyProfileId}`, { replace: true });
            return;
          }
          navigate("/admin", { replace: true });
          return;
        }
      }

      // Admin impersonation: load a specific profile by ID
      if (adminViewIdLocal) {

        const { data: isAdminData, error: roleError } = await supabase.rpc("is_admin");
        if (isAdminData === true) {

          const { data: profileData, error: profileError } = await supabase
            .from("personal_profiles")
            .select("*")
            .eq("id", adminViewIdLocal)
            .single();

          if (profileError || !profileData) {
            if (!profileRef.current) {
              setLoadError(
                profileError
                  ? `Couldn't fetch this hub: ${profileError.message}`
                  : "This hub no longer exists, or your access to it was revoked.",
              );
            } else {
              console.warn("[dashboard] admin refetch returned empty; keeping current profile");
            }
            return;
          }



          const normalizedProfile = {
            ...profileData,
            header_type: profileData.header_type || "color",
            header_color: profileData.header_color || "#6BCB77",
            background_color: profileData.background_color || "#ffffff",
            pfp_position: profileData.pfp_position || "center",
          };

          setProfile(normalizedProfile);
          setIsAdminView(true);
          setAdminViewName(`@${profileData.username}`);

          // Fetch all sibling profiles for the same user (multi-profile switcher in admin view)
          const [linksResult, blocksResult, siblingsResult] = await Promise.all([
            supabase
              .from("personal_links")
              .select("*")
              .eq("profile_id", profileData.id)
              .or("is_archived.is.null,is_archived.eq.false")
              .order("sort_order", { ascending: true }),
            supabase
              .from("personal_blocks")
              .select("*")
              .eq("profile_id", profileData.id)
              .or("is_archived.is.null,is_archived.eq.false")
              .order("sort_order", { ascending: true }),
            supabase
              .from("personal_profiles")
              .select("*")
              .eq("user_id", profileData.user_id)
              .order("created_at", { ascending: true }),
          ]);

          setLinks(linksResult.data || []);
          setBlocks(blocksResult.data || []);
          if (siblingsResult.data && siblingsResult.data.length > 1) {
            setAllProfiles(siblingsResult.data.map(p => ({
              ...p,
              header_type: p.header_type || "color",
              header_color: p.header_color || "#6BCB77",
              background_color: p.background_color || "#ffffff",
              pfp_position: p.pfp_position || "center",
            })));
          }
          setLoading(false);
          return;
        }
        setProfile(null);
        setIsAdminView(false);
        setLoadError(roleError ? "We couldn’t verify admin access. Please try again." : "Admin access is required to view this dashboard.");
        return;
      }

      // Fetch all profiles for this user (multi-profile support)
      // Include profiles the user owns AND demo profiles they created as a sales rep
      const { data: allProfilesData, error: profileError } = await supabase
        .from("personal_profiles")
        .select("*")
        .or(`user_id.eq.${user.id},sales_rep_id.eq.${user.id},created_by_rep_id.eq.${user.id}`)
        .order("created_at", { ascending: true });

      if (profileError || !allProfilesData || allProfilesData.length === 0) {
        // Never eject a user who is already actively editing. A transient RLS/network
        // hiccup or a re-fetch shouldn't kick a rep out of their draft.
        if (profileRef.current) {
          console.warn("[dashboard] refetch returned empty; keeping current profile", profileError);
          return;
        }
        // A real fetch failure is not the same as "no profiles yet". Never send a
        // user to onboarding because of a network/RLS hiccup.
        if (profileError) {
          setLoadError(`Couldn't load your profiles: ${profileError.message}`);
          return;
        }

        // Sales reps without any demos yet should go back to the partner portal, not onboarding
        const { data: repRow } = await supabase
          .from("sales_reps")
          .select("id")
          .eq("id", user.id)
          .maybeSingle();
        if (repRow) {
          navigate("/rep/restaurants");
          return;
        }
        // User is authenticated but has no profile - redirect to onboarding
        navigate("/onboarding");
        return;
      }

      // Select active profile: from URL param, or default to first
      const selectedProfile = requestedProfileIdLocal
        ? allProfilesData.find(p => p.id === requestedProfileIdLocal && p.user_id === user.id)
        : allProfilesData[0];
      if (!selectedProfile) { setLoadError("This hub is unavailable for your account."); setLoading(false); return; }

      const normalizedProfile = {
        ...selectedProfile,
        header_type: selectedProfile.header_type || "color",
        header_color: selectedProfile.header_color || "#6BCB77",
        background_color: selectedProfile.background_color || "#ffffff",
        pfp_position: selectedProfile.pfp_position || "center",
      };

      // Check for expired trial and auto-downgrade
      if (
        normalizedProfile.subscription_status === "trialing" &&
        normalizedProfile.trial_ends_at &&
        new Date(normalizedProfile.trial_ends_at) <= new Date()
      ) {
        await supabase
          .from("personal_profiles")
          .update({ subscription_status: "expired" })
          .eq("id", normalizedProfile.id);
        normalizedProfile.subscription_status = "expired";
      }

      setProfile(normalizedProfile);
      setAllProfiles(allProfilesData.map(p => ({
        ...p,
        header_type: p.header_type || "color",
        header_color: p.header_color || "#6BCB77",
        background_color: p.background_color || "#ffffff",
        pfp_position: p.pfp_position || "center",
      })));

      // Parallel fetch links and blocks - filter out archived content, strictly scoped by profile_id
      const [linksResult, blocksResult] = await Promise.all([
        supabase
          .from("personal_links")
          .select("*")
          .eq("profile_id", selectedProfile.id)
          .or("is_archived.is.null,is_archived.eq.false")
          .order("sort_order", { ascending: true }),
        supabase
          .from("personal_blocks")
          .select("*")
          .eq("profile_id", selectedProfile.id)
          .or("is_archived.is.null,is_archived.eq.false")
          .order("sort_order", { ascending: true }),
      ]);

      setLinks(linksResult.data || []);
      setBlocks(blocksResult.data || []);
      hasLoadedRef.current = true;
    } catch (err) {
      console.error("Error loading data:", err);
      // Don't eject on transient errors. Only surface a toast if we've never loaded.
      if (!profileRef.current) {
        setLoadError(err instanceof Error ? err.message : "Unexpected error while loading this hub.");
        toast.error("Failed to load your profile");
      } else {
        toast.error("Reconnecting…", { duration: 2000 });
      }

    } finally {
      setLoading(false);
    }
  }, [navigate]);


  useEffect(() => {
    loadData();
  }, [loadData]);

  // Capture welcome param on mount (before profile loads) to avoid race condition
  useEffect(() => {
    if (searchParams.get("welcome") === "true") {
      welcomeParamRef.current = true;
      // Preserve every other param (profile_id, admin_view_*, tab) so we don't
      // accidentally kick a rep out of the draft they were sent to edit.
      const next = new URLSearchParams(searchParams);
      next.delete("welcome");
      setSearchParams(next, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Intentionally empty - run once on mount


  // Show welcome tutorial + confetti after profile loads if we had the welcome param
  useEffect(() => {
    if (welcomeParamRef.current && profile) {
      const dismissKey = `tapaway_personal_welcome_dismissed_${profile.id}`;
      const alreadyDismissed = localStorage.getItem(dismissKey);
      
      if (!alreadyDismissed) {
        setShowWelcomeTutorial(true);
        setShowConfetti(true);
        toast.success("Thank you for joining TapAway! 🎉", {
          description: "Start customizing your profile below.",
          duration: 5000,
        });
      }
      welcomeParamRef.current = false;
    }
  }, [profile]);

  // One-time Card Club offer for signups that selected it at checkout.
  // This is the only way to join Card Club. No self-serve subscribe exists.
  useEffect(() => {
    if (profile && profile.onboarding_source !== "legacy_restaurant_migration" && !profile.onboarding_source?.startsWith("payment_first") && profile.plan_type !== "personal_hosted" && localStorage.getItem(PENDING_CARD_CLUB_KEY) && !profile.has_card_addon) {
      setShowCardClubOffer(true);
    }
  }, [profile]);

  // No longer auto-showing card modal

  // Handle upgrade success from URL param
  useEffect(() => {
    const upgradeStatus = searchParams.get("upgrade");
    const sessionId = searchParams.get("session_id");
    
    if (upgradeStatus === "success" && sessionId && profile) {
      // Verify the upgrade
      const verifyUpgrade = async () => {
        try {
          const { data, error } = await supabase.functions.invoke("verify-personal-upgrade", {
            body: { sessionId },
          });
          
          if (error) throw error;
          
          if (data?.success) {
            toast.success("Welcome to Pro! 🎉", {
              description: data.newUsername !== profile.username 
                ? `Your new URL is tapaway.co/${data.newUsername}`
                : "Your upgrade is complete.",
            });
            
            // Reload profile to get updated data
            loadData();
          }
        } catch (err) {
          console.error("Error verifying upgrade:", err);
        } finally {
          // Clear URL params
          setSearchParams({});
        }
      };
      
      verifyUpgrade();
    }
  }, [searchParams, profile, setSearchParams, loadData]);


  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please upload an image file");
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      toast.error("Image must be less than 20MB");
      return;
    }

    // Compress if > 2MB.
    let processedFile: Blob = file;
    if (file.size > 2 * 1024 * 1024) {
      try {
        processedFile = await compressImage(file);
      } catch {
        toast.error("Failed to process image");
        return;
      }
    }

    const objectUrl = URL.createObjectURL(processedFile);
    setRawImageUrl(objectUrl);

    setCropperOpen(true);
  };

  const handleCropComplete = useCallback(async (croppedBlob: Blob, previewDataUrl?: string) => {
    if (!profile) return;

    setUploadingPhoto(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const filePath = `${user.id}/${profile.id}/profile.jpg`;

      const { error: uploadError } = await supabase.storage
        .from("personal-photos")
        .upload(filePath, croppedBlob, {
          upsert: true,
          contentType: croppedBlob.type || "image/jpeg",
        });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("personal-photos")
        .getPublicUrl(filePath);

      const urlWithCacheBust = `${publicUrl}?t=${Date.now()}`;

      const { data: updatedRow, error: updateError } = await supabase
        .from("personal_profiles")
        .update({ profile_photo_url: urlWithCacheBust })
        .eq("id", profile.id)
        .select("profile_photo_url")
        .single();

      if (updateError) throw updateError;

      setProfile({
        ...profile,
        profile_photo_url: updatedRow?.profile_photo_url ?? urlWithCacheBust,
      });

      invalidateProfileCache(profile.username);

      toast.success("Photo updated!");
    } catch (err) {
      console.error("Error uploading photo:", err);
      toast.error("Failed to upload photo");
    } finally {
      setUploadingPhoto(false);
    }
  }, [profile]);


  const handleUpgrade = useCallback(async (planType: "monthly" | "yearly") => {
    if (!profile) return;
    
    setUpgrading(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-personal-upgrade", {
        body: {
          profileId: profile.id,
          email: profile.email,
          planType,
          currentUsername: profile.username,
        },
      });

      if (error) throw error;
      
      if (data?.url) {
        window.location.href = data.url;
      } else {
        throw new Error("No checkout URL returned");
      }
    } catch (err) {
      console.error("Error creating upgrade checkout:", err);
      toast.error("Failed to start upgrade. Please try again.");
      setUpgrading(false);
    }
  }, [profile]);

  const copyProfileUrl = useCallback(async () => {
    if (!profile) return;
    try {
      await navigator.clipboard.writeText(`https://tapaway.co/${profile.username}`);
      setCopied(true);
      toast.success("Link copied!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy");
    }
  }, [profile]);

  // handleSignOut is defined after flushAutosave so it can flush pending
  // edits before the auth session (and this page) goes away.

  const handleDesignUpdate = useCallback((updates: {
    backgroundColor?: string | null;
    profilePhotoUrl?: string | null;
    bannerImageUrl?: string | null;
    headerType?: string | null;
  }) => {
    if (profile) {
      const updatedProfile = {
        ...profile,
        background_color: updates.backgroundColor !== undefined ? updates.backgroundColor : profile.background_color,
        profile_photo_url: updates.profilePhotoUrl !== undefined ? updates.profilePhotoUrl : profile.profile_photo_url,
        header_image_url: updates.bannerImageUrl !== undefined ? updates.bannerImageUrl : profile.header_image_url,
        header_type: updates.headerType !== undefined ? updates.headerType : (profile as any).header_type,
      };

      setProfile(updatedProfile);

      // Invalidate public profile cache
      invalidateProfileCache(profile.username);
    }
  }, [profile]);

  // Autosave: notified by children whenever they mutate local state.
  const handleEdit = useCallback(() => {
    editTickRef.current += 1;
    setEditTick(editTickRef.current);
    setAutosaveStatus(prev => (prev === "saving" ? prev : "editing"));
    // An edit invalidates any pending Undo.
    if (undoTargetRef.current) undoTargetRef.current = null;
    if (savedBadgeTimerRef.current) {
      clearTimeout(savedBadgeTimerRef.current);
      savedBadgeTimerRef.current = null;
    }
  }, []);

  const flushAutosave = useCallback(async () => {
    if (savingRef.current) {
      pendingReflushRef.current = true;
      return;
    }
    const heroPending = heroEditorRef.current?.hasPendingChanges;
    const contentPending = unifiedContentRef.current?.hasPendingChanges;
    if (!heroPending && !contentPending) return;

    savingRef.current = true;
    setSaving(true);
    setAutosaveStatus("saving");

    // Snapshot BEFORE the flush so Undo can restore the state that existed
    // BEFORE this batch of edits. That's the previous known DB state.
    const previousDbSnapshot = lastSavedSnapshotRef.current;

    try {
      const saves: Promise<void>[] = [];
      if (heroPending) saves.push(heroEditorRef.current!.saveAllChanges());
      if (contentPending) saves.push(unifiedContentRef.current!.saveAllChanges());
      const results = await Promise.allSettled(saves);
      const failed = results.some(r => r.status === "rejected");
      if (failed) {
        const reason = (results.find(r => r.status === "rejected") as PromiseRejectedResult).reason;
        console.error("Autosave failed:", reason);
        const detail = reason instanceof Error ? reason.message : "Couldn't save your latest changes.";
        toast.error(detail, { id: "autosave-failed" });
        setAutosaveStatus("error");
        return;
      }

      // Success. The current state is now what's in the DB.
      const newSnapshot = {
        hero: heroEditorRef.current?.getSnapshot() ?? null,
        content: unifiedContentRef.current?.getSnapshot() ?? null,
      };
      undoTargetRef.current = previousDbSnapshot.hero || previousDbSnapshot.content
        ? previousDbSnapshot
        : null;
      lastSavedSnapshotRef.current = newSnapshot;
      setAutosaveStatus("saved");
      if (savedBadgeTimerRef.current) clearTimeout(savedBadgeTimerRef.current);
      savedBadgeTimerRef.current = setTimeout(() => {
        setAutosaveStatus(current => (current === "saved" ? "idle" : current));
        undoTargetRef.current = null;
      }, 8000);
    } finally {
      savingRef.current = false;
      setSaving(false);
      if (pendingReflushRef.current) {
        pendingReflushRef.current = false;
        // Re-arm debounce for edits that arrived while we were saving.
        editTickRef.current += 1;
        setEditTick(editTickRef.current);
      }
    }
  }, []);

  // Debounced autosave: 1.5s idle after the last edit.
  useEffect(() => {
    if (editTick === 0) return;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      flushAutosave();
    }, 1500);
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [editTick, flushAutosave]);

  // Flush on tab-hide and best-effort on beforeunload.
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
          debounceTimerRef.current = null;
        }
        flushAutosave();
      }
    };
    const handleBeforeUnload = () => {
      // Fire-and-forget. We can't await async work reliably here.
      const heroPending = heroEditorRef.current?.hasPendingChanges;
      const contentPending = unifiedContentRef.current?.hasPendingChanges;
      if (heroPending) heroEditorRef.current!.saveAllChanges().catch(() => {});
      if (contentPending) unifiedContentRef.current!.saveAllChanges().catch(() => {});
    };
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [flushAutosave]);

  // Prime the last-saved snapshot once profile + children are mounted.
  useEffect(() => {
    if (!profile) return;
    const t = setTimeout(() => {
      lastSavedSnapshotRef.current = {
        hero: heroEditorRef.current?.getSnapshot() ?? null,
        content: unifiedContentRef.current?.getSnapshot() ?? null,
      };
    }, 100);
    return () => clearTimeout(t);
  }, [profile?.id]);

  const handleUndo = useCallback(() => {
    const target = undoTargetRef.current;
    if (!target) return;
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (savedBadgeTimerRef.current) {
      clearTimeout(savedBadgeTimerRef.current);
      savedBadgeTimerRef.current = null;
    }
    if (target.hero) heroEditorRef.current?.restoreSnapshot(target.hero);
    if (target.content) unifiedContentRef.current?.restoreSnapshot(target.content);
    undoTargetRef.current = null;
    setAutosaveStatus("editing");
  }, []);

  const handleRetry = useCallback(() => {
    flushAutosave();
  }, [flushAutosave]);

  // Sign out only after any pending edits in the debounce window are
  // flushed. Otherwise those edits are silently lost (the autosave
  // beforeunload flush is fire-and-forget and can't be awaited).
  const handleSignOut = useCallback(async () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    try {
      await flushAutosave();
    } catch (err) {
      console.error("[dashboard] sign-out autosave flush failed:", err);
    }
    await supabase.auth.signOut();
    navigate("/personal");
  }, [navigate, flushAutosave]);


  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!profile) {
    // Never leave the user on a blank page. Explain what failed and offer a way out.
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="max-w-md w-full text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-destructive/10 mb-4">
            <AlertTriangle className="h-7 w-7 text-destructive" />
          </div>
          <h1 className="text-xl font-bold mb-2">Unable to load profile data</h1>
          <p className="text-sm text-muted-foreground mb-6">
            {loadError ?? "The hub data came back empty. This is usually a temporary connection issue."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              onClick={() => {
                setLoading(true);
                loadData();
              }}
              className="gap-2"
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
            {adminViewId ? (
              <Button variant="outline" onClick={() => navigate("/admin/personal-accounts")}>
                Back to Admin
              </Button>
            ) : isSalesRep ? (
              <Button variant="outline" onClick={() => navigate("/rep/restaurants")}>
                Back to My Businesses
              </Button>
            ) : (
              <Button variant="outline" onClick={() => navigate("/")}>
                Go Home
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }


  // Prepare blocks for preview with proper typing
  const previewBlocks = blocks.map(b => ({
    ...b,
    content: b.content as Record<string, unknown>,
    is_active: b.is_active ?? true,
  }));

  const isRepDemo = !!profile.sales_rep_id && !profile.is_approved;
  const isTrialing = profile.subscription_status === "trialing";
  const pipelineStatus = profile.pipeline_status || "draft";

  const handleSaveDraft = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const { error } = await supabase
        .from("personal_profiles")
        .update({ pipeline_status: "draft" } as any)
        .eq("id", profile.id);
      if (error) { toast.error("Failed to save draft"); return; }
      setProfile(p => p ? { ...p, pipeline_status: "draft" } : p);
      toast.success("Draft saved");
      if (isRepDemo) navigate("/rep/restaurants");
    } finally {
      setSubmitting(false);
    }
  };


  const handleSubmitForReview = async () => {
    // Guard at entry. The username search below is async, so without this a
    // double-tap would run the whole submit flow twice.
    if (submitting) return;
    setSubmitting(true);
    try {
    // Auto-generate a vanity slug from the business name if the username is
    // still the placeholder "demo-xxxxxx" created at demo-hub spin-up.
    let nextUsername: string | null = null;
    const currentUsername = (profile.username || "").toLowerCase();
    if (currentUsername.startsWith("demo-")) {
      const base = (profile.full_name || "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 40);

      if (base.length >= 2) {
        // Find the first non-colliding variant: base, base-2, base-3, ...
        for (let i = 0; i < 25; i++) {
          const candidate = i === 0 ? base : `${base}-${i + 1}`;
          const { data: available } = await supabase.rpc("is_username_available", {
            check_username: candidate,
          });
          if (available === true) {
            nextUsername = candidate;
            break;
          }
        }
      }
    }

    // NOTE: never write review_note / review_note_at here. The
    // `guard_profile_approval_fields` DB trigger rejects the whole update for
    // non-admins, which silently kept hubs stuck in "changes_requested".
    const note = submitNote.trim().slice(0, 600);
    const updates: Record<string, unknown> = {
      pipeline_status: "ready_for_review",
      submitted_for_review_at: new Date().toISOString(),
      rep_note: note || null,
      rep_note_at: note ? new Date().toISOString() : null,
    };
    if (nextUsername) updates.username = nextUsername;

    const { error } = await supabase
      .from("personal_profiles")
      .update(updates as any)
      .eq("id", profile.id);
    if (error) { toast.error(`Failed to submit: ${error.message}`); return; }

    setSubmitOpen(false);
    setSubmitNote("");
    if (nextUsername) {
      setProfile(p => p ? { ...p, username: nextUsername! } : p);
      toast.success(`Sent for approval. Public URL will be /${nextUsername}`);
    } else {
      toast.success("Sent to admin for approval");
    }
    navigate("/rep/restaurants");
    } finally {
      setSubmitting(false);
    }
  };


  const handleRecallDraft = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const { error } = await supabase
        .from("personal_profiles")
        .update({ pipeline_status: "draft", submitted_for_review_at: null } as any)
        .eq("id", profile.id);
      if (error) { toast.error("Failed to recall"); return; }
      setProfile(p => p ? { ...p, pipeline_status: "draft", submitted_for_review_at: null } : p);
      toast.success("Pulled back to draft");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div data-dashboard-tab={activeTab} className={cn("customer-workspace min-h-screen bg-background overflow-x-hidden max-w-full", pickupWorkspace && "pickup-workspace")}>
      {showConfetti && <ConfettiEffect onComplete={() => setShowConfetti(false)} />}
      {isAdminView && (
        <AdminViewBanner name={adminViewName} backTo={ownerDashboardView ? "/admin?section=accounts" : "/admin/personal-accounts"} />
      )}

      {/* Rep-demo editing banner */}
      {isRepDemo && (
        <div className="sticky top-0 z-[55] bg-emerald-500/10 border-b border-emerald-500/30 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
                Editing demo hub
              </span>
              <span className="text-sm font-medium text-foreground truncate">
                {profile.full_name}
              </span>
              <span className={cn(
                "text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-wide",
                pipelineStatus === "ready_for_review" && "bg-amber-500/20 text-amber-700 dark:text-amber-300",
                pipelineStatus === "draft" && "bg-white/10 text-muted-foreground",
                pipelineStatus === "approved" && "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300",
              )}>
                {pipelineStatus === "ready_for_review" ? "Ready for review" : pipelineStatus === "approved" ? "Approved" : "Draft"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {pipelineStatus === "ready_for_review" ? (
                <>
                  <span className="text-xs text-muted-foreground hidden sm:inline">Awaiting admin approval</span>
                  <Button size="sm" variant="outline" onClick={handleRecallDraft} disabled={submitting}>
                    Recall to draft
                  </Button>
                </>
              ) : (
                <>
                  <Button size="sm" variant="outline" onClick={handleSaveDraft} disabled={submitting}>
                    Save draft
                  </Button>
                  <Button size="sm" className="bg-emerald-500 hover:bg-emerald-400 text-[#0a0e1a]" onClick={() => { setSubmitNote(profile.rep_note || ""); setSubmitOpen(true); }}>
                    Submit for review
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Rep submit-for-review dialog with an optional note to the admin */}
      <Dialog open={submitOpen} onOpenChange={(o) => { if (!submitting) setSubmitOpen(o); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Submit for review</DialogTitle>
            <DialogDescription>
              Add an optional note for the admin. Anything they should know about this demo.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={submitNote}
            onChange={(e) => setSubmitNote(e.target.value)}
            placeholder="Optional. E.g. Owner wants the logo bigger; still waiting on their Yelp link."
            rows={4}
            maxLength={600}
            disabled={submitting}
          />
          <div className="text-[11px] text-muted-foreground text-right">{submitNote.length}/600</div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSubmitOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button
              className="bg-emerald-500 hover:bg-emerald-400 text-[#0a0e1a]"
              onClick={handleSubmitForReview}
              disabled={submitting}
            >
              {submitting ? "Submitting…" : "Send to admin"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>


      {/* Admin change-request banner (below the rep control strip) */}
      {isRepDemo && pipelineStatus === "changes_requested" && profile.review_note && (
        <div className="bg-amber-500/10 border-b border-amber-500/30">
          <div className="max-w-7xl mx-auto px-4 py-3">
            <div className="flex items-start gap-3">
              <div className="text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-wide bg-amber-500/20 text-amber-700 dark:text-amber-300 mt-0.5 shrink-0">
                Changes requested
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-foreground whitespace-pre-wrap">
                  {profile.review_note}
                </p>
                {profile.review_note_at && (
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Admin note · {new Date(profile.review_note_at).toLocaleString()}
                  </p>
                )}
              </div>
              <Button
                size="sm"
                className="bg-emerald-500 hover:bg-emerald-400 text-[#0a0e1a] shrink-0"
                onClick={handleSubmitForReview}
              >
                Resubmit
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur-lg border-b border-border">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <a href="/personal" className="font-black text-xl tracking-tight text-foreground">
              TapAway
            </a>
            <div className="flex items-center gap-2">
               {allProfiles.length > 1 && (
                 <span className="text-xs text-muted-foreground hidden md:inline">
                   @{profile.username}
                 </span>
               )}
              {isSalesRep && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate("/rep/restaurants")}
                  className="border-emerald-400/30 bg-emerald-400/10 text-emerald-700 hover:bg-emerald-400/15 dark:text-emerald-200"
                >
                  <ArrowLeftRight className="h-4 w-4 mr-1" />
                  Partner Portal
                </Button>
              )}
              {isAffiliate && (
                <Button variant="outline" size="sm" onClick={() => navigate("/affiliate")}>
                  <Users className="h-4 w-4 mr-1" />
                  Affiliate
                </Button>
              )}
              
              <CustomerNotifications inline={pickupWorkspace} />
              {pickupWorkspace && <CustomerGuide compact activeTab={activeTab} onNavigate={setActiveTab} />}
              <Button variant="ghost" size="icon" aria-label="Sign out" onClick={handleSignOut} className="h-11 w-11">
                <LogOut className="h-5 w-5" />
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Layout: Dashboard + Preview Panel */}
      <div className={cn("max-w-7xl mx-auto flex overflow-x-hidden", pickupWorkspace && "justify-center")}>
        {/* Dashboard Content */}
        <main className={cn("flex-1 min-w-0 w-full px-4 py-6 pb-24 md:pb-8 overflow-x-hidden", pickupWorkspace ? "max-w-5xl sm:px-6" : "max-w-2xl")}>
          {profile.subscription_status === "active" && justClaimed && (
            <ActivationWelcomeCard
              profileId={profile.id}
              username={profile.username}
              onOpenTab={(tab) => { setActiveTab(tab === "content" ? "links" : tab); window.scrollTo({ top: 0, behavior: "smooth" }); }}
            />
          )}

          {/* Profile Header */}
          <div 
            id="profile-header" 
            className={cn(
              "flex items-center mb-6 transition-all",
              pickupWorkspace ? "gap-3 border-b border-border pb-4" : "gap-4 rounded-lg p-2 -m-2",
              coachHighlight === "welcome" && "ring-2 ring-primary ring-offset-2"
            )}
          >
            {profile.profile_photo_url ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    disabled={uploadingPhoto}
                    aria-label="Edit hub photo"
                    className="relative h-16 w-16 rounded-full overflow-hidden group flex-shrink-0"
                  >
                    <img
                      src={profile.profile_photo_url}
                      alt={profile.full_name}
                      className={cn("h-full w-full", pickupWorkspace ? "bg-white object-contain p-1.5" : "object-cover")}
                    />
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      {uploadingPhoto ? (
                        <Loader2 className="h-5 w-5 text-white animate-spin" />
                      ) : (
                        <Camera className="h-5 w-5 text-white" />
                      )}
                    </div>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-44">
                  <DropdownMenuItem
                    onClick={() => {
                      if (!profile.profile_photo_url) return;
                      // Keep any existing cache-buster so the cropper fetches the
                      // freshly-replaced image; add one if missing.
                      const url = profile.profile_photo_url;
                      const busted = url.includes("?") ? url : `${url}?t=${Date.now()}`;
                      setRawImageUrl(busted);
                      setCropperOpen(true);
                    }}
                  >
                    Crop current photo
                  </DropdownMenuItem>

                  <DropdownMenuItem onClick={() => fileInputRef.current?.click()}>
                    Replace photo
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhoto}
                aria-label="Upload hub photo"
                className="relative h-16 w-16 rounded-full overflow-hidden group flex-shrink-0"
              >
                <div className="w-full h-full bg-muted flex items-center justify-center">
                  <span className="text-xl font-bold text-muted-foreground">
                    {profile.full_name.charAt(0)}
                  </span>
                </div>
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  {uploadingPhoto ? (
                    <Loader2 className="h-5 w-5 text-white animate-spin" />
                  ) : (
                    <Camera className="h-5 w-5 text-white" />
                  )}
                </div>
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoSelect}
              className="hidden"
            />

            <div className="flex-1 min-w-0">
              {pickupWorkspace && <p className="mb-0.5 text-xs font-medium text-muted-foreground">Owner dashboard</p>}
              <h1 className={cn("font-bold text-foreground", pickupWorkspace ? "break-words text-xl leading-tight tracking-tight sm:text-2xl" : "text-lg")}>{profile.full_name}</h1>
              <button
                id="profile-url"
                onClick={copyProfileUrl}
                className={cn(
                  "flex items-center gap-1 min-h-[44px] text-sm text-muted-foreground hover:text-foreground transition-colors",
                  coachHighlight === "share" && "ring-2 ring-primary ring-offset-2 rounded px-1 -mx-1"
                )}
              >
                tapaway.co/{profile.username}
                {copied ? (
                  <Check className="h-3 w-3 text-primary" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
              </button>
              {/* Trial badge for referred users */}
              {profile.referred_by && profile.subscription_status === "trialing" && profile.trial_ends_at && (
                (() => {
                  const daysLeft = Math.max(0, Math.ceil((new Date(profile.trial_ends_at!).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
                  return (
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary font-medium">
                        <Star className="h-3 w-3 inline mr-1" />
                        Pro Trial · {daysLeft}d left
                      </span>
                      <span className="text-xs text-muted-foreground">
                        via @{profile.referred_by}
                      </span>
                    </div>
                  );
                })()
              )}
              {/* Trial expired message */}
              {profile.referred_by && profile.subscription_status !== "trialing" && profile.subscription_status !== "active" && (
                <p className="text-xs text-muted-foreground mt-1">
                  Your free trial has ended.{" "}
                  <button onClick={() => handleUpgrade("yearly")} className="text-primary underline">
                    Upgrade to Pro
                  </button>
                </p>
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => window.open(`/${profile.username}${isRepDemo ? "?rep_preview=1" : isAdminView ? "?admin_preview=1" : ""}`, "_blank", "noopener,noreferrer")}
            >
              <Eye className="h-4 w-4 mr-1" />
              {isRepDemo ? "Preview" : "View"}
            </Button>
          </div>

        {profile.plan_type === "personal_hosted" && !isAdminView && <div className="mb-6"><PersonalHubGuide key={profile.id} profileId={profile.id} username={profile.username} onGoToTab={tab=>{setActiveTab(tab);window.scrollTo({top:0,behavior:"smooth"});}}/></div>}
        {!pickupWorkspace && <div className="mb-6"><CustomerGuide activeTab={activeTab} onNavigate={tab => { setActiveTab(tab); window.scrollTo({ top: 0, behavior: "smooth" }); }} /></div>}
        {!pickupWorkspace && hasManagedLocations && activeTab === "overview" && <div className="mb-5 rounded-xl border bg-card p-4 space-y-3"><div><h2 className="font-semibold">{hasPickupLocations ? "One hub, two pickup locations" : "One dashboard for every location"}</h2><p className="mt-1 text-sm text-muted-foreground">{hasPickupLocations ? "Update your hub, edit pickup details, and prepare text updates here." : "Update your main hub, manage fridge links, and prepare text alerts here."}</p></div><div className="flex flex-wrap gap-2"><Button onClick={() => setActiveTab("locations")}><MapPin className="mr-2 h-4 w-4" />{hasPickupLocations ? "Edit pickup locations" : "Manage locations"}</Button><Button variant="outline" onClick={() => setActiveTab("sms")}><MessageSquare className="mr-2 h-4 w-4" />{hasPickupLocations ? "Customer messages" : "Text updates"}</Button></div></div>}
        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={(tab) => { setActiveTab(tab); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="space-y-6">
          <TabsList className={"hidden md:flex flex-wrap w-full h-auto gap-1 p-2"}>
            <TabsTrigger 
              id="tab-overview"
              value="overview" 
              className="flex items-center gap-2"
            >
              <LayoutDashboard className="h-4 w-4" />
              <span className="hidden sm:inline">Overview</span>
            </TabsTrigger>
            <TabsTrigger 
              id="tab-links"
              value="links" 
              className={cn(
                "flex items-center gap-2",
                coachHighlight === "links" && "ring-2 ring-primary ring-offset-2"
              )}
            >
              <Link2 className="h-4 w-4" />
              <span className="hidden sm:inline">Links</span>
            </TabsTrigger>
            <TabsTrigger 
              id="tab-design"
              value="design" 
              className={cn(
                "flex items-center gap-2",
                coachHighlight === "design" && "ring-2 ring-primary ring-offset-2"
              )}
            >
              <Palette className="h-4 w-4" />
              <span className="hidden sm:inline">Design</span>
            </TabsTrigger>
            {hasManagedLocations && <TabsTrigger value="locations" className="flex items-center gap-2"><MapPin className="h-4 w-4" /><span>Locations</span></TabsTrigger>}
            <TabsTrigger value="leads" className="flex items-center gap-2">
              <Mail className="h-4 w-4" />
              <span className="hidden sm:inline">Customer info</span>
            </TabsTrigger>
            <TabsTrigger value="sms" className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              <span className="hidden sm:inline">{hasPickupLocations ? "Messages" : "SMS"}</span>
            </TabsTrigger>
            <TabsTrigger value="analytics" className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              <span className="hidden sm:inline">Stats</span>
            </TabsTrigger>
            <TabsTrigger value="plan" className="flex items-center gap-2">
              <Sparkles className="h-4 w-4" />
              <span className="hidden sm:inline">Plan</span>
            </TabsTrigger>
            {!isTrialing && (
              <TabsTrigger value="cards" className="flex items-center gap-2">
                <CreditCard className="h-4 w-4" />
                <span className="hidden sm:inline">Cards</span>
              </TabsTrigger>
            )}
            {!isTrialing && allProfiles.length > 1 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="flex items-center gap-1.5">
                    <ArrowLeftRight className="h-4 w-4" />
                    Switch Profile
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {allProfiles.filter(p => p.id !== profile.id).map((p) => (
                    <DropdownMenuItem
                      key={p.id}
                      onClick={() => {
                        const next = switchTargetParams(p.id);
                        setSearchParams(next);
                        setLoading(true);
                        loadData(next);
                      }}
                    >
                      @{p.username}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            <DashboardOverview
              profile={profile}
              links={links}
              isTrialing={isTrialing}
              isReadOnlyView={isAdminView}
              pickupWorkspace={pickupWorkspace}
              onGoToTab={(tab) => { setActiveTab(tab); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            />
          </TabsContent>

          {/* Links Tab */}
          <TabsContent value="links" className="space-y-6">
            {/* Hero Editor */}
            <DashboardHeroEditor
              ref={heroEditorRef}
              profileId={profile.id}
              username={profile.username}
              fullName={profile.full_name}
              headline={profile.headline}
              bio={profile.bio}
              planType={profile.plan_type}
              showUsername={profile.show_username ?? true}
              usernameLocked={!!profile.is_approved && !isAdminView}

              onUpdate={(updates) => setProfile(prev => prev ? { ...prev, ...updates } : null)}
              onPendingChangesChange={setHeroHasPending}
              onEdit={handleEdit}
            />
            
            <div className="border-t pt-6">
              <DashboardUnifiedContent
                ref={unifiedContentRef}
                profileId={profile.id}
                username={profile.username}
                links={links}
                blocks={blocks}
                onLinksChange={setLinks}
                onBlocksChange={setBlocks}
                onPendingChangesChange={setHasPendingChanges}
                onEdit={handleEdit}
                onDiscardRequest={loadData}
                planType={profile.plan_type}
                onUpgrade={() => handleUpgrade("yearly")}
              />
             </div>


             {/* Mobile preview is now a floating FAB + drawer */}
          </TabsContent>

          {/* Design Tab */}
          <TabsContent value="design" className="space-y-6">
            <DashboardDesignTab
              profileId={profile.id}
              backgroundColor={profile.background_color}
              profilePhotoUrl={profile.profile_photo_url}
              bannerImageUrl={profile.header_image_url}
              headerType={(profile as any).header_type ?? null}
              isFoundingUser={profile.is_founding_user}
              showFoundingBadge={profile.show_founding_badge}
              buttonsOnly={profile.buttons_only === true}
              onButtonsOnlyChange={(value) => {
                setProfile(prev => prev ? { ...prev, buttons_only: value } : null);
                invalidateProfileCache(profile.username);
              }}
              onUpdate={handleDesignUpdate}
            />

            {/* Contact Card Settings */}
            <div className="border-t pt-6">
              <DashboardContactCard
                profileId={profile.id}
                username={profile.username}
                fullName={profile.full_name}
                email={profile.email}
                profilePhotoUrl={profile.profile_photo_url}
                initialSettings={{
                  contact_enabled: profile.contact_enabled || false,
                  contact_name: profile.contact_name,
                  contact_email: profile.contact_email,
                  contact_photo_url: profile.contact_photo_url,
                  contact_phone: profile.contact_phone,
                  contact_company: profile.contact_company,
                  contact_title: profile.contact_title,
                  contact_address: profile.contact_address,
                  contact_website: profile.contact_website,
                  contact_display_style: profile.contact_display_style,
                  contact_button_label: profile.contact_button_label,
                }}
                onUpdate={() => loadData()}
                onDisplayStyleChange={(style) => setProfile(prev => prev ? { ...prev, contact_display_style: style } : null)}
              />
            </div>
          </TabsContent>

          {/* Customer info Tab */}
          {hasManagedLocations && <TabsContent value="locations" className="space-y-4"><DashboardLocationsTab key={profile.id} profileId={profile.id} username={profile.username} pickupMode={hasPickupLocations} maxLocations={pickupLimit} /></TabsContent>}
          <TabsContent value="leads" className="space-y-4">
            <EmailLeadsTab profileId={profile.id} />
          </TabsContent>

          {/* SMS Marketing Tab */}
          <TabsContent value="sms" className="space-y-4">
            {hasManagedLocations ? <LocationSmsMarketingTab key={profile.id} profileId={profile.id} username={profile.username} businessName={profile.full_name} pickupMode={hasPickupLocations} readOnlyInbox={ownerDashboardView} /> : <SmsMarketingTab profileId={profile.id} />}
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics" className="space-y-4">
            <AdvancedAnalyticsTab
              profileId={profile.id}
              planType={profile.plan_type}
              subscriptionStatus={profile.subscription_status}
              onUpgrade={() => handleUpgrade("yearly")}
            />
          </TabsContent>



          {/* Plan Tab */}
          <TabsContent value="plan" className="space-y-4">
            <PersonalBillingTab
              profile={{
                id: profile.id,
                plan_type: profile.plan_type,
                subscription_status: profile.subscription_status,
                onboarding_source: profile.onboarding_source,
                stripe_customer_id: profile.stripe_customer_id,
                stripe_subscription_id: profile.stripe_subscription_id,
                trial_ends_at: profile.trial_ends_at,
                stripe_billing_email: profile.stripe_billing_email,
                email: profile.email,
              }}
              onUpgrade={() => handleUpgrade("monthly")}
              onPlanChange={loadData}
            />
          </TabsContent>

          {/* Cards Tab */}
          <TabsContent value="cards" className="space-y-4">
            <CardsTab
              paymentFirst={profile.onboarding_source?.startsWith("payment_first") || false}
              migratedLegacy={profile.onboarding_source === "legacy_restaurant_migration"}
              profileId={profile.id}
              userId={profile.user_id}
              hasCardAddon={profile.has_card_addon || false}
              planType={profile.plan_type}
              stripeCustomerId={profile.stripe_customer_id}
              fullName={profile.full_name}
            />
          </TabsContent>
        </Tabs>
      </main>

        {/* Desktop Preview Panel */}
        {(!pickupWorkspace || activeTab === "links" || activeTab === "design") && <aside className="hidden xl:block w-[340px] sticky top-20 h-[calc(100vh-5rem)] py-6 pr-4">
          <ProfilePreviewPanel
            profile={profile}
            links={links}
            blocks={previewBlocks}
          />
        </aside>}
      </div>

      {/* Autosave status */}
      <AutosaveStatusBar
        status={autosaveStatus}
        onUndo={handleUndo}
        onRetry={handleRetry}
        canUndo={!!undoTargetRef.current}
      />


      {/* Image Cropper. Profile photo (square) */}
      {rawImageUrl && (
        <ImageCropper
          open={cropperOpen}
          onOpenChange={(open) => {
            setCropperOpen(open);
            if (!open) {
              setRawImageUrl(null);
            }
          }}
          imageSrc={rawImageUrl}
          onCropComplete={handleCropComplete}
          aspectRatio={1}
          cropShape="round"
          minZoom={1}
          title="Adjust your profile photo"
        />
      )}


      {/* Welcome Coach Marks */}
      <WelcomeCoachMarks
        active={showWelcomeTutorial}
        onComplete={() => {
          localStorage.setItem(`tapaway_personal_welcome_dismissed_${profile.id}`, 'true');
          setShowWelcomeTutorial(false);
          setCoachHighlight(null);
        }}
        highlightedStep={coachHighlight}
        onHighlightChange={setCoachHighlight}
      />

      {/* One-time Card Club offer (signup selection) */}
      {showCardClubOffer && profile.onboarding_source !== "legacy_restaurant_migration" && !profile.onboarding_source?.startsWith("payment_first") && profile.plan_type !== "personal_hosted" && (
        <CardClubWelcomeOffer
          profileId={profile.id}
          onDone={() => setShowCardClubOffer(false)}
        />
      )}

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav
        activeTab={activeTab}
        onTabChange={(tab) => { setActiveTab(tab); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
        isAffiliate={isAffiliate}
        hasLocations={hasManagedLocations}
        hasPickupLocations={hasPickupLocations}
        pickupWorkspace={pickupWorkspace}
        allProfiles={allProfiles.map(p => ({ id: p.id, username: p.username }))}
        activeProfileId={profile.id}
        onSwitchProfile={(profileId) => {
          const next = switchTargetParams(profileId);
          setSearchParams(next);
          setLoading(true);
          loadData(next);
        }}
        isTrialing={isTrialing}
      />

      <div className="px-4 pb-24 md:pb-8">
        <LegalFooter />
      </div>
    </div>

  );
};

export default memo(PersonalDashboard);
