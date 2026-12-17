import React, { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { MobileBranding } from '../config/branding';
import { mobileApi, setMobileAuthToken } from '../services/api';

interface LoginScreenProps {
  branding: MobileBranding;
  onInstituteChange: (slug: string) => void;
  onAuthenticated: () => void;
}

export function LoginScreen({
  branding,
  onInstituteChange,
  onAuthenticated,
}: LoginScreenProps) {
  const [mode, setMode] = useState<'email' | 'otp'>('email');
  const [slug, setSlug] = useState(branding.tenantSlug);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin() {
    setError(null);
    setLoading(true);
    try {
      if (mode === 'email') {
        const res = await mobileApi.loginEmail(email, password, slug);
        setMobileAuthToken(res.accessToken);
        onInstituteChange(slug);
        onAuthenticated();
      } else if (!otpSent) {
        await mobileApi.requestOtp(phone, slug);
        setOtpSent(true);
      } else {
        const res = await mobileApi.verifyOtp(phone, otp, slug);
        setMobileAuthToken(res.accessToken);
        onInstituteChange(slug);
        onAuthenticated();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={[styles.title, { color: branding.primaryColor }]}>{branding.appName}</Text>
        <Text style={styles.subtitle}>Student Learning Portal</Text>

        <View style={styles.modeRow}>
          <TouchableOpacity
            onPress={() => setMode('email')}
            style={[styles.modeBtn, mode === 'email' && { backgroundColor: branding.primaryColor }]}
          >
            <Text style={[styles.modeText, mode === 'email' && styles.modeTextActive]}>Email</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setMode('otp')}
            style={[styles.modeBtn, mode === 'otp' && { backgroundColor: branding.primaryColor }]}
          >
            <Text style={[styles.modeText, mode === 'otp' && styles.modeTextActive]}>Mobile OTP</Text>
          </TouchableOpacity>
        </View>

        {!branding.isWhiteLabel && (
          <TextInput
            value={slug}
            onChangeText={setSlug}
            placeholder="Institute Code (e.g. naushad-chemistry)"
            style={styles.input}
            autoCapitalize="none"
          />
        )}

        {mode === 'email' ? (
          <>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="Email Address"
              style={styles.input}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              style={styles.input}
              secureTextEntry
            />
          </>
        ) : (
          <>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              placeholder="Mobile (+919876500002)"
              style={styles.input}
              keyboardType="phone-pad"
            />
            {otpSent && (
              <TextInput
                value={otp}
                onChangeText={setOtp}
                placeholder="6-Digit OTP"
                style={styles.input}
                keyboardType="number-pad"
              />
            )}
          </>
        )}

        {error && <Text style={styles.error}>{error}</Text>}

        <TouchableOpacity
          onPress={handleLogin}
          disabled={loading}
          style={[styles.submitBtn, { backgroundColor: branding.primaryColor }]}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitText}>
              {mode === 'email' ? 'Sign In' : otpSent ? 'Verify OTP' : 'Send OTP'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: '#F8FAFC' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 24, borderWidth: 1, borderColor: '#E2E8F0' },
  title: { fontSize: 22, fontWeight: '700' },
  subtitle: { fontSize: 13, color: '#64748B', marginTop: 4, marginBottom: 16 },
  modeRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  modeBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, backgroundColor: '#F1F5F9', alignItems: 'center' },
  modeText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  modeTextActive: { color: '#FFFFFF' },
  input: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, padding: 12, marginBottom: 12, fontSize: 14 },
  error: { color: '#DC2626', fontSize: 12, marginBottom: 10 },
  submitBtn: { borderRadius: 10, paddingVertical: 13, alignItems: 'center', marginTop: 4 },
  submitText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
});

