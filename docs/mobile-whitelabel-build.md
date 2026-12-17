# White-Label Android APK / AAB Build Guide (Single Codebase)

All coaching institutes share the **exact same React Native source code** in `apps/mobile/`. Branding, package identifiers, icons, splash screens, and colors are injected at build time via `apps/mobile/app.config.ts` and `apps/mobile/eas.json`.

---

## 1. Per-Institute Configuration

Create a JSON file under `apps/mobile/tenants/<slug>.json` (for example, `apps/mobile/tenants/naushad-chemistry.json`):

```json
{
  "slug": "naushad-chemistry",
  "appName": "Naushad Chemistry Classes",
  "androidPackage": "com.naushadchemistry.app",
  "primaryColor": "#0F766E",
  "secondaryColor": "#134E4A",
  "splashBackgroundColor": "#0F766E",
  "iconPath": "./assets/tenants/naushad-chemistry/icon.png",
  "splashImagePath": "./assets/tenants/naushad-chemistry/splash.png",
  "apiUrl": "https://api.lmsplatform.com/api/v1",
  "isWhiteLabel": true
}
```

Place the institute's brand assets at:
- `apps/mobile/assets/tenants/<slug>/icon.png` (1024x1024 PNG)
- `apps/mobile/assets/tenants/<slug>/splash.png` (1284x2778 PNG)

---

## 2. Generating a Separate APK or AAB with Expo EAS Build

1. **Install EAS CLI & Authenticate**:

   ```bash
   npm install -g eas-cli
   eas login
   ```

2. **Build an Internal Testing APK for Naushad Chemistry Classes**:

   ```bash
   cd apps/mobile
   eas build --platform android --profile naushad-chemistry-apk
   ```

3. **Build a Google Play Production AAB for Naushad Chemistry Classes**:

   ```bash
   cd apps/mobile
   eas build --platform android --profile naushad-chemistry-aab
   ```

4. **Build Any New Institute Dynamically (Without Editing `eas.json`)**:

   ```bash
   cd apps/mobile
   EXPO_PUBLIC_TENANT_SLUG=apex-physics eas build --platform android --profile production-aab
   ```

---

## 3. Google Play Distribution Best Practice

- Publish each white-label `.aab` under the **institute's own Google Play Developer account** using its unique `androidPackage` (e.g., `com.naushadchemistry.app`) to comply with Google Play's repetitive-app policies.
- Use **EAS Update** (`eas update`) for instant over-the-air JS bug fixes across all white-label builds from the single codebase.

