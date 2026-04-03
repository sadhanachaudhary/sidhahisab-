import { useTenant } from "@/context/TenantContext";
import tenentService from "@/services/tenentService";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

const ASSET_BASE = "https://crossbiz-api.apexpath.com/uploads/";

const fileUrl = (path?: string | null) => {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return `${ASSET_BASE}${path}`;
};

interface ProfileData {
  banner: string | null;
  logo: string | null;
  qrCode: string | null;
  businessName: string;
  businessUrl: string;
  gstNo: string | null;
  address: string | null;
  planName: string | null;
  planExpire: boolean | null;
  subscriptionStart: string | null;
  subscriptionEnd: string | null;
}

interface ProfileContextType {
  profile: ProfileData | null;
  loading: boolean;
  refreshProfile: () => Promise<void>;
}

const ProfileContext = createContext<ProfileContextType>({
  profile: null,
  loading: false,
  refreshProfile: async () => {},
});

export const ProfileProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { selectedTenant } = useTenant();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(false);

  const refreshProfile = useCallback(async () => {
    try {
      const tenantRef = selectedTenant?.TenantID;
      if (!tenantRef) return; // Wait for tenant selection

      setLoading(true);
      const res = await tenentService.getTenantDetails(tenantRef);
      const payload = res?.data;
      const t = payload?.tenant;

      const planNameApi = payload?.planName ?? payload?.planprice?.planName ?? null;

      const profileData: ProfileData = {
        banner: fileUrl(t?.businessCover),
        logo: fileUrl(t?.logo),
        qrCode: fileUrl(t?.qrPaymentcode),
        businessName: t?.name || "Business",
        businessUrl: t?.domain || "example.com",
        gstNo: t?.gstNo ?? null,
        address: [
          t?.streetNo,
          t?.streetAddress,
          t?.nearby,
          t?.city,
          t?.state,
          t?.pinCode,
          t?.country,
        ]
          .filter(Boolean)
          .join(", "),
        planName: planNameApi,
        planExpire: Boolean(payload?.planExpire),
        subscriptionStart: t?.subscriptionStartDate ?? null,
        subscriptionEnd: t?.subscriptionExpiryDate ?? null,
      };

      setProfile(profileData);
    } catch (err) {
      console.error("❌ Failed to fetch profile:", err);
    } finally {
      setLoading(false);
    }
  }, [selectedTenant]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  return (
    <ProfileContext.Provider value={{ profile, loading, refreshProfile }}>
      {children}
    </ProfileContext.Provider>
  );
};

export const useProfile = () => useContext(ProfileContext);
