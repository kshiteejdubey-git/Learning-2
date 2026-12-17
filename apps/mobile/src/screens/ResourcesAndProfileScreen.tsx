import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ScreenCapture from 'expo-screen-capture';
import { MobileBranding } from '../config/branding';
import { mobileApi } from '../services/api';

export function ResourcesAndProfileScreen({
  branding,
  section,
  onLogout,
}: {
  branding: MobileBranding;
  section: 'pdfs' | 'ebooks' | 'notifications' | 'payments' | 'profile';
  onLogout: () => void;
}) {
  const [materials, setMaterials] = useState<Array<{ id: string; title: string; watermarkEnabled: boolean }>>([]);
  const [payments, setPayments] = useState<Array<{ id: string; orderNumber: string; netAmountPaise: number; status: string; course?: { title: string } }>>([]);
  const [notifications, setNotifications] = useState<Array<{ id: string; title: string; body: string; createdAt: string }>>([]);
  const [profile, setProfile] = useState<{ rollNumber?: string; batchName?: string; targetExam?: string; user: { fullName: string; email?: string; phone?: string } } | null>(null);
  const [selectedMaterial, setSelectedMaterial] = useState<{ id: string; title: string; watermarkEnabled: boolean } | null>(null);

  useEffect(() => {
    if (section !== 'pdfs' && section !== 'ebooks' && !selectedMaterial) {
      return;
    }

    ScreenCapture.preventScreenCaptureAsync('protected-study-materials').catch(() => undefined);
    const subscription = ScreenCapture.addScreenshotListener(() => {
      Alert.alert(
        'Screenshot Restricted',
        'Screenshots and external downloads are disabled for protected study materials.',
      );
    });

    return () => {
      subscription.remove();
      ScreenCapture.allowScreenCaptureAsync('protected-study-materials').catch(() => undefined);
    };
  }, [section, selectedMaterial]);

  useEffect(() => {
    if (section === 'pdfs') {
      mobileApi.getStudyMaterials('PDF_NOTES').then(setMaterials).catch(() => undefined);
    } else if (section === 'ebooks') {
      mobileApi.getStudyMaterials('EBOOK').then(setMaterials).catch(() => undefined);
    } else if (section === 'payments') {
      mobileApi.getPayments().then(setPayments).catch(() => undefined);
    } else if (section === 'notifications' || section === 'profile') {
      mobileApi
        .getProfile()
        .then((res) => {
          setProfile(res.student);
          setNotifications(res.notifications);
        })
        .catch(() => undefined);
    }
  }, [section]);

  const titles: Record<typeof section, string> = {
    pdfs: 'PDF Notes',
    ebooks: 'E-books',
    notifications: 'Notifications',
    payments: 'Payment History',
    profile: 'Student Profile',
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.heading}>{titles[section]}</Text>

      {(section === 'pdfs' || section === 'ebooks') &&
        materials.map((m) => (
          <TouchableOpacity
            key={m.id}
            style={styles.card}
            onPress={() => setSelectedMaterial(m)}
          >
            <Text style={styles.cardTitle}>{m.title}</Text>
            <Text style={styles.cardMeta}>
              {m.watermarkEnabled ? 'Protected & Watermarked • Tap to View' : 'Protected In-App Access • Tap to View'}
            </Text>
          </TouchableOpacity>
        ))}

      <Modal
        visible={Boolean(selectedMaterial)}
        animationType="slide"
        onRequestClose={() => setSelectedMaterial(null)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle} numberOfLines={1}>
              {selectedMaterial?.title}
            </Text>
            <TouchableOpacity onPress={() => setSelectedMaterial(null)} style={styles.closeBtn}>
              <Text style={styles.closeBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.protectedBanner}>
            <Text style={styles.protectedBannerText}>
              Protected In-App View • Screenshots, screen recording &amp; external downloads are disabled.
            </Text>
          </View>
          <View style={styles.viewerBody}>
            <Text style={styles.viewerTitle}>{selectedMaterial?.title}</Text>
            <Text style={styles.viewerSubtitle}>
              {selectedMaterial?.watermarkEnabled
                ? 'Dynamic student watermark active on this document.'
                : 'Streamed securely inside the app.'}
            </Text>
          </View>
        </View>
      </Modal>

      {section === 'notifications' &&
        notifications.map((n) => (
          <View key={n.id} style={styles.card}>
            <Text style={styles.cardTitle}>{n.title}</Text>
            <Text style={styles.cardMeta}>{n.body}</Text>
          </View>
        ))}

      {section === 'payments' &&
        payments.map((p) => (
          <View key={p.id} style={styles.card}>
            <Text style={styles.cardTitle}>{p.course?.title ?? 'Course'}</Text>
            <Text style={styles.cardMeta}>
              {p.orderNumber} • ₹{(p.netAmountPaise / 100).toFixed(0)} • {p.status}
            </Text>
          </View>
        ))}

      {section === 'profile' && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{profile?.user.fullName ?? 'Student'}</Text>
          <Text style={styles.cardMeta}>{profile?.user.email ?? profile?.user.phone}</Text>
          <Text style={styles.cardMeta}>
            Roll: {profile?.rollNumber ?? '—'} • Batch: {profile?.batchName ?? '—'}
          </Text>
          <Text style={styles.cardMeta}>Target Exam: {profile?.targetExam ?? '—'}</Text>

          <TouchableOpacity
            onPress={onLogout}
            style={[styles.btn, { backgroundColor: branding.primaryColor, marginTop: 16 }]}
          >
            <Text style={styles.btnText}>Logout</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={async () => {
              await mobileApi.logoutAll().catch(() => undefined);
              onLogout();
            }}
            style={styles.dangerBtn}
          >
            <Text style={styles.dangerText}>Logout All Devices</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  heading: { fontSize: 18, fontWeight: '700', color: '#0F172A', marginBottom: 12 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#E2E8F0' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  cardMeta: { fontSize: 12, color: '#64748B', marginTop: 4 },
  btn: { borderRadius: 8, paddingVertical: 11, alignItems: 'center' },
  btnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  dangerBtn: { borderRadius: 8, paddingVertical: 11, alignItems: 'center', marginTop: 8, borderWidth: 1, borderColor: '#FCA5A5' },
  dangerText: { color: '#DC2626', fontSize: 13, fontWeight: '600' },
  modalContainer: { flex: 1, backgroundColor: '#0F172A' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 48, paddingBottom: 12, backgroundColor: '#1E293B' },
  modalTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', flex: 1, marginRight: 12 },
  closeBtn: { backgroundColor: '#334155', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  closeBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  protectedBanner: { backgroundColor: '#064E3B', paddingHorizontal: 16, paddingVertical: 8 },
  protectedBannerText: { color: '#A7F3D0', fontSize: 11, fontWeight: '600', textAlign: 'center' },
  viewerBody: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  viewerTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '700', textAlign: 'center' },
  viewerSubtitle: { color: '#94A3B8', fontSize: 13, marginTop: 8, textAlign: 'center' },
});

