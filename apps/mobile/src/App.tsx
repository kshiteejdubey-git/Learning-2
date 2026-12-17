import React, { useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { DEFAULT_BRANDING, MobileBranding } from './config/branding';
import { CoursesAndVideoScreen } from './screens/CoursesAndVideoScreen';
import { LiveAndTestsScreen } from './screens/LiveAndTestsScreen';
import { LoginScreen } from './screens/LoginScreen';
import { ResourcesAndProfileScreen } from './screens/ResourcesAndProfileScreen';
import { mobileApi, setMobileAuthToken } from './services/api';

type TabKey =
  | 'courses'
  | 'live'
  | 'tests'
  | 'pdfs'
  | 'ebooks'
  | 'notifications'
  | 'payments'
  | 'profile';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'courses', label: 'My Courses & Videos' },
  { key: 'live', label: 'Live Classes' },
  { key: 'tests', label: 'Test Series' },
  { key: 'pdfs', label: 'PDF Notes' },
  { key: 'ebooks', label: 'E-books' },
  { key: 'notifications', label: 'Notifications' },
  { key: 'payments', label: 'Payments' },
  { key: 'profile', label: 'Profile' },
];

export default function App() {
  const [branding, setBranding] = useState<MobileBranding>(DEFAULT_BRANDING);
  const [authenticated, setAuthenticated] = useState(false);
  const [tab, setTab] = useState<TabKey>('courses');

  async function syncBranding(slug: string) {
    try {
      const resolved = await mobileApi.resolveBranding(slug);
      const wl = resolved.whiteLabelSetting;
      setBranding((prev) => ({
        ...prev,
        tenantSlug: slug,
        appName: wl?.appName ?? resolved.name ?? prev.appName,
        primaryColor: wl?.primaryColor ?? prev.primaryColor,
        secondaryColor: wl?.secondaryColor ?? prev.secondaryColor,
      }));
    } catch {
      // Keep build-time branding if offline
    }
  }

  function handleLogout() {
    void mobileApi.logout().catch(() => undefined);
    setMobileAuthToken(null);
    setAuthenticated(false);
  }

  if (!authenticated) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <LoginScreen
          branding={branding}
          onInstituteChange={(slug) => void syncBranding(slug)}
          onAuthenticated={() => setAuthenticated(true)}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={[styles.header, { backgroundColor: branding.primaryColor }]}>
        <Text style={styles.headerTitle}>{branding.appName}</Text>
        <Text style={styles.headerSub}>{branding.tenantSlug}</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabBar}>
        {TABS.map((t) => {
          const active = t.key === tab;
          return (
            <TouchableOpacity
              key={t.key}
              onPress={() => setTab(t.key)}
              style={[
                styles.tabItem,
                active && { borderBottomWidth: 2, borderBottomColor: branding.primaryColor },
              ]}
            >
              <Text style={[styles.tabLabel, active && { color: branding.primaryColor, fontWeight: '700' }]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.content}>
        {tab === 'courses' && <CoursesAndVideoScreen branding={branding} />}
        {tab === 'live' && <LiveAndTestsScreen branding={branding} section="live" />}
        {tab === 'tests' && <LiveAndTestsScreen branding={branding} section="tests" />}
        {(tab === 'pdfs' ||
          tab === 'ebooks' ||
          tab === 'notifications' ||
          tab === 'payments' ||
          tab === 'profile') && (
          <ResourcesAndProfileScreen
            branding={branding}
            section={tab}
            onLogout={handleLogout}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { paddingHorizontal: 16, paddingVertical: 14 },
  headerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  headerSub: { color: '#E2E8F0', fontSize: 11, marginTop: 2 },
  tabBar: { flexGrow: 0, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  tabItem: { paddingHorizontal: 14, paddingVertical: 12 },
  tabLabel: { fontSize: 13, color: '#64748B' },
  content: { flex: 1 },
});
