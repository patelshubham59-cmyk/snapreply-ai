import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, SafeAreaView, ScrollView, View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import * as Clipboard from 'expo-clipboard';

const MODES = [
  { id: 'reply', label: 'Write a reply', hint: 'Create a thoughtful response' },
  { id: 'explain', label: 'Explain', hint: 'Understand the meaning and intent' },
  { id: 'summarize', label: 'Summarize', hint: 'Get the key points quickly' },
  { id: 'translate', label: 'Translate', hint: 'Translate into another language' },
];
const TONES = ['Friendly', 'Professional', 'Casual', 'Polite'];
const API_URL = process.env.EXPO_PUBLIC_API_URL;

export default function App() {
  const [mode, setMode] = useState('reply');
  const [tone, setTone] = useState('Friendly');
  const [message, setMessage] = useState('');
  const [targetLanguage, setTargetLanguage] = useState('English');
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const selectedMode = useMemo(() => MODES.find(item => item.id === mode), [mode]);

  async function generate() {
    const cleanMessage = message.trim();
    if (!cleanMessage) {
      Alert.alert('Add a message', 'Paste or type a message first.');
      return;
    }
    if (!API_URL) {
      Alert.alert('Setup needed', 'The secure AI service has not been connected yet. Your message has not been sent anywhere.');
      return;
    }
    setLoading(true);
    setError('');
    setResult('');
    try {
      const response = await fetch(API_URL.replace(/\/$/, '') + '/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, tone, message: cleanMessage, targetLanguage }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not generate a result. Please try again.');
      if (!data.result || typeof data.result !== 'string') throw new Error('The AI service returned an empty response.');
      setResult(data.result.trim());
    } catch (e) {
      setError(e.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function copyResult() {
    if (!result) return;
    await Clipboard.setStringAsync(result);
    Alert.alert('Copied', 'Your result is on the clipboard.');
  }

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView style={s.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
          <View style={s.topbar}>
            <View style={s.logo}><Text style={s.logoText}>✦</Text></View>
            <Text style={s.brand}>SnapReply <Text style={s.brandAccent}>AI</Text></Text>
            <View style={s.pill}><View style={s.dot} /><Text style={s.pillText}>YOUR AI ASSISTANT</Text></View>
          </View>

          <Text style={s.eyebrow}>COMMUNICATE WITH CONFIDENCE</Text>
          <Text style={s.title}>Your messages.{ '\n' }<Text style={s.titleAccent}>Better responses.</Text></Text>
          <Text style={s.subtitle}>Write clearly, understand faster, and find the right words.</Text>

          <View style={s.card}>
            <Text style={s.label}>WHAT WOULD YOU LIKE TO DO?</Text>
            <View style={s.modeGrid}>
              {MODES.map(item => (
                <TouchableOpacity key={item.id} onPress={() => { setMode(item.id); setResult(''); setError(''); }} style={[s.mode, mode === item.id && s.modeSelected]} accessibilityRole="button" accessibilityState={{ selected: mode === item.id }}>
                  <Text style={[s.modeTitle, mode === item.id && s.modeTitleSelected]}>{item.label}</Text>
                  <Text style={[s.modeHint, mode === item.id && s.modeHintSelected]}>{item.hint}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={s.sectionHead}>
              <Text style={s.label}>YOUR MESSAGE</Text>
              <Text style={s.counter}>{message.length}/4000</Text>
            </View>
            <TextInput value={message} onChangeText={value => { setMessage(value.slice(0, 4000)); setError(''); }} placeholder="Paste a message or type what you want help with…" placeholderTextColor="#9A94A8" multiline maxLength={4000} style={s.input} textAlignVertical="top" accessibilityLabel="Your message" />

            {mode === 'translate' && (
              <View style={s.languageWrap}>
                <Text style={s.label}>TRANSLATE TO</Text>
                <TextInput value={targetLanguage} onChangeText={setTargetLanguage} placeholder="e.g. Hindi, Spanish, French" placeholderTextColor="#9A94A8" style={s.languageInput} maxLength={40} />
              </View>
            )}

            <Text style={s.label}>RESPONSE TONE</Text>
            <View style={s.tones}>
              {TONES.map(item => (
                <TouchableOpacity key={item} onPress={() => setTone(item)} style={[s.tone, tone === item && s.toneSelected]} accessibilityRole="button" accessibilityState={{ selected: tone === item }}>
                  <Text style={[s.toneText, tone === item && s.toneTextSelected]}>{item}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity style={[s.generate, loading && s.generateDisabled]} onPress={generate} disabled={loading} accessibilityRole="button">
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.generateText}>✦  {mode === 'reply' ? 'Generate reply' : mode === 'explain' ? 'Explain message' : mode === 'summarize' ? 'Summarize message' : 'Translate message'}</Text>}
            </TouchableOpacity>
            <Text style={s.privacy}>Your text is sent only when you tap the button and the AI service is configured.</Text>
          </View>

          {error ? <View style={s.errorBox}><Text style={s.errorText}>{error}</Text></View> : null}
          {result ? (
            <View style={s.resultCard}>
              <View style={s.resultHeader}><Text style={s.label}>YOUR RESULT</Text><Text style={s.resultTag}>READY</Text></View>
              <Text style={s.resultText}>{result}</Text>
              <TouchableOpacity onPress={copyResult} style={s.copyButton}><Text style={s.copyText}>▢  Copy result</Text></TouchableOpacity>
            </View>
          ) : null}
          <Text style={s.footer}>Made to make every message better.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F7F5FC' },
  container: { padding: 20, paddingTop: 18, paddingBottom: 36, maxWidth: 720, width: '100%', alignSelf: 'center' },
  topbar: { flexDirection: 'row', alignItems: 'center', marginBottom: 34 },
  logo: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#6D3BE8', alignItems: 'center', justifyContent: 'center' },
  logoText: { color: '#fff', fontSize: 22, fontWeight: '800' },
  brand: { color: '#211936', fontSize: 20, fontWeight: '800', marginLeft: 10 },
  brandAccent: { color: '#7548E8' },
  pill: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', backgroundColor: '#EEE9FA', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 7 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#6D3BE8', marginRight: 6 },
  pillText: { fontSize: 9, color: '#6744BB', fontWeight: '800', letterSpacing: 0.7 },
  eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1.7, color: '#7957C8', marginBottom: 10 },
  title: { fontSize: 34, lineHeight: 41, fontWeight: '900', color: '#211936', letterSpacing: -1 },
  titleAccent: { color: '#7548E8' },
  subtitle: { fontSize: 15, lineHeight: 23, color: '#777184', marginTop: 10, marginBottom: 24, maxWidth: 440 },
  card: { backgroundColor: '#fff', borderRadius: 22, padding: 18, borderWidth: 1, borderColor: '#EEEAF5', shadowColor: '#26164A', shadowOpacity: 0.05, shadowRadius: 18, elevation: 2 },
  label: { fontSize: 10, fontWeight: '900', letterSpacing: 1.1, color: '#81798F', marginBottom: 11 },
  modeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginBottom: 23 },
  mode: { width: '48%', flexGrow: 1, minHeight: 75, padding: 12, borderRadius: 13, backgroundColor: '#F7F5FA', borderWidth: 1, borderColor: '#F0EDF5' },
  modeSelected: { backgroundColor: '#F1EBFF', borderColor: '#9B7AEF' },
  modeTitle: { color: '#403750', fontWeight: '800', fontSize: 13, marginBottom: 5 },
  modeTitleSelected: { color: '#6335D3' },
  modeHint: { color: '#898294', fontSize: 10, lineHeight: 15 },
  modeHintSelected: { color: '#7359B2' },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between' },
  counter: { color: '#A39CAD', fontSize: 10, marginBottom: 11 },
  input: { minHeight: 135, backgroundColor: '#FBFAFD', borderColor: '#EAE5F1', borderWidth: 1, borderRadius: 14, padding: 14, fontSize: 14, lineHeight: 21, color: '#29213A', marginBottom: 20 },
  languageWrap: { marginBottom: 18 },
  languageInput: { backgroundColor: '#FBFAFD', borderColor: '#EAE5F1', borderWidth: 1, borderRadius: 12, padding: 12, color: '#29213A', marginBottom: 4 },
  tones: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 21 },
  tone: { borderWidth: 1, borderColor: '#E8E2F0', borderRadius: 24, paddingVertical: 9, paddingHorizontal: 14 },
  toneSelected: { borderColor: '#8059E5', backgroundColor: '#F2EDFF' },
  toneText: { color: '#6D657A', fontSize: 12, fontWeight: '600' },
  toneTextSelected: { color: '#6335D3', fontWeight: '800' },
  generate: { minHeight: 52, backgroundColor: '#6D3BE8', borderRadius: 14, alignItems: 'center', justifyContent: 'center', shadowColor: '#6D3BE8', shadowOpacity: 0.2, shadowRadius: 8, elevation: 3 },
  generateDisabled: { opacity: 0.7 },
  generateText: { color: '#fff', fontWeight: '900', fontSize: 15 },
  privacy: { textAlign: 'center', color: '#9B95A5', fontSize: 10, lineHeight: 15, marginTop: 12 },
  errorBox: { backgroundColor: '#FFF0F0', borderColor: '#F4CCCC', borderWidth: 1, borderRadius: 12, padding: 13, marginTop: 15 },
  errorText: { color: '#A52A2A', fontSize: 13, lineHeight: 19 },
  resultCard: { backgroundColor: '#fff', borderRadius: 20, padding: 18, borderWidth: 1, borderColor: '#EAE4F5', marginTop: 18 },
  resultHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  resultTag: { color: '#32845A', backgroundColor: '#EAF8F0', fontSize: 9, fontWeight: '900', borderRadius: 20, paddingHorizontal: 9, paddingVertical: 5, overflow: 'hidden' },
  resultText: { color: '#30283E', fontSize: 15, lineHeight: 23, marginTop: 8 },
  copyButton: { alignSelf: 'flex-start', backgroundColor: '#F1EBFF', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, marginTop: 16 },
  copyText: { color: '#6335D3', fontWeight: '800', fontSize: 12 },
  footer: { textAlign: 'center', color: '#AAA3B5', fontSize: 11, marginTop: 24 },
});
