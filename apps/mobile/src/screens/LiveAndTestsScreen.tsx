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

export function LiveAndTestsScreen({
  branding,
  section,
}: {
  branding: MobileBranding;
  section: 'live' | 'tests';
}) {
  const [liveClasses, setLiveClasses] = useState<
    Array<{ id: string; title: string; provider: string; status: string; scheduledAt: string; recordingVideoId: string | null }>
  >([]);
  const [tests, setTests] = useState<Array<{ id: string; title: string; durationMinutes: number; totalMarks: string }>>([]);
  const [activeExam, setActiveExam] = useState<{
    testId: string;
    title: string;
    questions: Array<{ id: string; questionType: string; promptText: string; options: Array<{ id: string; label: string; optionText: string }> }>;
  } | null>(null);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  useEffect(() => {
    if (section === 'live') {
      mobileApi.getLiveClasses().then(setLiveClasses).catch(() => undefined);
    } else {
      mobileApi.listTests().then(setTests).catch(() => undefined);
    }
  }, [section]);

  async function handleJoinLive(id: string) {
    setResultMsg(null);
    try {
      const res = await mobileApi.joinLiveClass(id);
      const url = res.recordingUrl ?? res.joinUrl;
      if (url) {
        await Linking.openURL(url);
      } else {
        setResultMsg('Attendance recorded! Class link will open shortly.');
      }
    } catch (err) {
      setResultMsg(err instanceof Error ? err.message : 'Enrollment required to join');
    }
  }

  async function handleStartTest(testId: string) {
    setResultMsg(null);
    const res = await mobileApi.startTest(testId);
    setAnswers({});
    setActiveExam({ testId, title: res.test.title, questions: res.questions });
  }

  function selectOpt(qId: string, optId: string, isMulti: boolean) {
    const prev = answers[qId] ?? [];
    if (!isMulti) {
      setAnswers({ ...answers, [qId]: [optId] });
    } else {
      setAnswers({
        ...answers,
        [qId]: prev.includes(optId) ? prev.filter((x) => x !== optId) : [...prev, optId],
      });
    }
  }

  async function handleSubmitExam() {
    if (!activeExam) return;
    const res = await mobileApi.submitTest(activeExam.testId, answers);
    setResultMsg(`Submitted! Score: ${res.score}/${res.maxScore}${res.rank ? ` (Rank #${res.rank})` : ''}`);
    setActiveExam(null);
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.heading}>{section === 'live' ? 'Live Classes' : 'Test Series'}</Text>
      {resultMsg && <Text style={styles.banner}>{resultMsg}</Text>}

      {section === 'live' ? (
        liveClasses.map((lc) => (
          <View key={lc.id} style={styles.card}>
            <Text style={styles.cardTitle}>{lc.title}</Text>
            <Text style={styles.cardMeta}>
              {lc.provider} • {lc.status} • {new Date(lc.scheduledAt).toLocaleString()}
            </Text>
            <TouchableOpacity
              onPress={() => handleJoinLive(lc.id)}
              style={[styles.btn, { backgroundColor: branding.primaryColor, marginTop: 10 }]}
            >
              <Text style={styles.btnText}>{lc.recordingVideoId ? 'Watch Recording' : 'Join Live Class'}</Text>
            </TouchableOpacity>
          </View>
        ))
      ) : activeExam ? (
        <View>
          <Text style={styles.cardTitle}>{activeExam.title}</Text>
          {activeExam.questions.map((q, i) => {
            const isMulti = q.questionType === 'MULTI_MCQ';
            return (
              <View key={q.id} style={styles.card}>
                <Text style={styles.qPrompt}>
                  Q{i + 1}. {q.promptText}
                </Text>
                {q.options.map((opt) => {
                  const selected = (answers[q.id] ?? []).includes(opt.id);
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      onPress={() => selectOpt(q.id, opt.id, isMulti)}
                      style={[
                        styles.optBtn,
                        selected && { borderColor: branding.primaryColor, backgroundColor: '#EFF6FF' },
                      ]}
                    >
                      <Text style={styles.optText}>
                        {opt.label}. {opt.optionText}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            );
          })}
          <TouchableOpacity
            onPress={handleSubmitExam}
            style={[styles.btn, { backgroundColor: '#059669', marginBottom: 24 }]}
          >
            <Text style={styles.btnText}>Submit Test</Text>
          </TouchableOpacity>
        </View>
      ) : (
        tests.map((t) => (
          <View key={t.id} style={styles.card}>
            <Text style={styles.cardTitle}>{t.title}</Text>
            <Text style={styles.cardMeta}>
              {t.durationMinutes} mins • {t.totalMarks} marks
            </Text>
            <TouchableOpacity
              onPress={() => handleStartTest(t.id)}
              style={[styles.btn, { backgroundColor: branding.primaryColor, marginTop: 10 }]}
            >
              <Text style={styles.btnText}>Start Test</Text>
            </TouchableOpacity>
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
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#E2E8F0' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0F172A', marginBottom: 4 },
  cardMeta: { fontSize: 12, color: '#64748B' },
  qPrompt: { fontSize: 14, fontWeight: '600', color: '#0F172A', marginBottom: 8 },
  optBtn: { borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10, marginTop: 6 },
  optText: { fontSize: 13, color: '#0F172A' },
  btn: { borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  btnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});

