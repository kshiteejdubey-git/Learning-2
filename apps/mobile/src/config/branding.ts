import Constants from 'expo-constants';

export interface MobileBranding {
  apiUrl: string;
  tenantSlug: string;
  appName: string;
  primaryColor: string;
  secondaryColor: string;
  isWhiteLabel: boolean;
}

const extra = (Constants.expoConfig?.extra ?? {}) as Partial<MobileBranding>;

export const DEFAULT_BRANDING: MobileBranding = {
  apiUrl: extra.apiUrl ?? process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1',
  tenantSlug: extra.tenantSlug ?? process.env.EXPO_PUBLIC_TENANT_SLUG ?? 'naushad-chemistry',
  appName: extra.appName ?? process.env.EXPO_PUBLIC_APP_NAME ?? 'LMS SaaS App',
  primaryColor: extra.primaryColor ?? '#2563EB',
  secondaryColor: extra.secondaryColor ?? '#1E40AF',
  isWhiteLabel: Boolean(extra.isWhiteLabel),
};

