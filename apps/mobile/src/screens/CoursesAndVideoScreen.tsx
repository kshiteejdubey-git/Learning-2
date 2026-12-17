import React, { useEffect, useState } from 'react';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MobileBranding } from '../config/branding';
import { mobileApi } from '../services/api';

export function CoursesAndVideoScreen({ branding }: { branding: MobileBranding }) {
  const [courses, setCourses] = useState<
    Array<{
      enrollmentId: string;
      courseId: string;
      title: string;
      progressPct: number;
      totalLessons: number;
      completedLessons: number;
      firstLessonId: string | null;
    }>
  >([]);
  const [activeVideo, setActiveVideo] = useState<{
    lessonId: string;
    title: string;
    playbackUrl?: string;
    durationSeconds: number;
  } | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    mobileApi
      .getMyLearning()
      .then((res) => setCourses(res.courses))
      .catch(() => undefined);
  }, []);

  async function openLesson(lessonId: string) {
    setStatusMsg(null);
    try {
      const res = await mobileApi.getLessonPlayback(lessonId);
      setActiveVideo({
        lessonId: res.lessonId,
        title: res.title,
        playbackUrl: res.video?.playbackUrl,
        durationSeconds: res.video?.durationSeconds ?? 600,
      });
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to load video');
    }
  }

  async function markComplete() {
    if (!activeVideo) return;
    await mobileApi.markLessonComplete(activeVideo.lessonId, activeVideo.durationSeconds);
    setStatusMsg('Lesson marked as completed!');
    const updated = await mobileApi.getMyLearning();
    setCourses(updated.courses);
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.heading}>My Courses &amp; Recorded Videos</Text>
      {statusMsg && <Text style={styles.banner}>{statusMsg}</Text>}

      {activeVideo && (
        <View style={styles.playerCard}>
          <Text style={styles.playerTitle}>{activeVideo.title}</Text>
          <Text style={styles.playerMeta}>Signed Bunny Stream HLS Ready</Text>
          <View style={styles.playerActions}>
            {activeVideo.playbackUrl && (
              <TouchableOpacity
                onPress={() => Linking.openURL(activeVideo.playbackUrl!)}
                style={[styles.btn, { backgroundColor: branding.primaryColor }]}
              >
                <Text style={styles.btnText}>Play Video Stream</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={markComplete} style={styles.outlineBtn}>
              <Text style={styles.outlineText}>Mark Completed</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {courses.length === 0 ? (
        <Text style={styles.empty}>No enrolled courses yet.</Text>
      ) : (
        courses.map((c) => (
          <View key={c.enrollmentId} style={styles.card}>
            <Text style={styles.cardTitle}>{c.title}</Text>
            <Text style={styles.cardMeta}>
              Progress: {c.progressPct}% ({c.completedLessons}/{c.totalLessons} lessons)
            </Text>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${c.progressPct}%`, backgroundColor: branding.primaryColor },
                ]}
              />
            </View>
            {c.firstLessonId && (
              <TouchableOpacity
                onPress={() => openLesson(c.firstLessonId!)}
                style={[styles.btn, { backgroundColor: branding.primaryColor, marginTop: 12 }]}
              >
                <Text style={styles.btnText}>Watch Recorded Lecture</Text>
              </TouchableOpacity>
            )}
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  heading: { fontSize: 18, fontWeight: '700', color: '#0F172A', marginBottom: 12 },
  banner: { backgroundColor: '#EFF6FF', color: '#1D4ED8', padding: 10, borderRadius: 8, marginBottom: 12, fontSize: 12 },
  empty: { color: '#64748B', fontSize: 13 },
  playerCard: { backgroundColor: '#0F172A', borderRadius: 12, padding: 16, marginBottom: 14 },
  playerTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  playerMeta: { color: '#94A3B8', fontSize: 12, marginTop: 4 },
  playerActions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#E2E8F0' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  cardMeta: { fontSize: 12, color: '#64748B', marginTop: 4 },
  progressTrack: { height: 6, backgroundColor: '#E2E8F0', borderRadius: 99, marginTop: 8, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 99 },
  btn: { borderRadius: 8, paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center' },
  btnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  outlineBtn: { borderRadius: 8, paddingVertical: 10, paddingHorizontal: 14, borderWidth: 1, borderColor: '#CBD5E1' },
  outlineText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
});

