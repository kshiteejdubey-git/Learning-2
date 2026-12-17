import * as fs from 'fs';
import * as path from 'path';

export interface WhiteLabelAppConfig {
  appName: string;
  slug: string;
  androidPackage: string;
  primaryColor: string;
  secondaryColor?: string;
  splashBackgroundColor?: string;
  iconPath?: string;
  splashImagePath?: string;
  apiUrl: string;
  isWhiteLabel?: boolean;
}

function loadTenantFlavor(): WhiteLabelAppConfig {
  const tenantSlug = process.env.EXPO_PUBLIC_TENANT_SLUG ?? 'lms-saas';
  const flavorPath = path.join(__dirname, 'tenants', `${tenantSlug}.json`);

  if (fs.existsSync(flavorPath)) {
    const raw = fs.readFileSync(flavorPath, 'utf-8');
    return JSON.parse(raw) as WhiteLabelAppConfig;
  }

  return {
    appName: process.env.EXPO_PUBLIC_APP_NAME ?? 'LMS SaaS App',
    slug: tenantSlug,
    androidPackage: process.env.EXPO_PUBLIC_ANDROID_PACKAGE ?? 'com.lmsplatform.app',
    primaryColor: process.env.EXPO_PUBLIC_PRIMARY_COLOR ?? '#2563EB',
    secondaryColor: process.env.EXPO_PUBLIC_SECONDARY_COLOR ?? '#1E40AF',
    splashBackgroundColor: process.env.EXPO_PUBLIC_PRIMARY_COLOR ?? '#2563EB',
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1',
    isWhiteLabel: false,
  };
}

const config = loadTenantFlavor();
const iconExists = config.iconPath && fs.existsSync(path.join(__dirname, config.iconPath));
const splashExists =
  config.splashImagePath && fs.existsSync(path.join(__dirname, config.splashImagePath));

export default {
  expo: {
    name: config.appName,
    slug: config.slug,
    version: '1.0.0',
    orientation: 'portrait',
    ...(iconExists ? { icon: config.iconPath } : {}),
    splash: {
      ...(splashExists ? { image: config.splashImagePath } : {}),
      resizeMode: 'contain',
      backgroundColor: config.splashBackgroundColor ?? config.primaryColor,
    },
    android: {
      package: config.androidPackage,
      ...(iconExists
        ? {
            adaptiveIcon: {
              foregroundImage: config.iconPath,
              backgroundColor: config.primaryColor,
            },
          }
        : {}),
    },
    extra: {
      apiUrl: process.env.EXPO_PUBLIC_API_URL ?? config.apiUrl,
      tenantSlug: config.slug,
      appName: config.appName,
      primaryColor: config.primaryColor,
      secondaryColor: config.secondaryColor ?? '#1E40AF',
      isWhiteLabel: Boolean(config.isWhiteLabel),
    },
  },
};
