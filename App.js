import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, AppState, SafeAreaView, ScrollView, View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, Share, Linking } from 'react-native';
import { useShareIntent } from './src/shareIntent';
import * as Clipboard from 'expo-clipboard';
import { restoreSession, signIn, signOut, signUp } from './src/auth';

const MODES = [
  { id: 'reply', label: 'Write a reply', hint: 'Create a thoughtful response' },
  { id: 'explain', label: 'Explain', hint: 'Understand meaning and intent' },
  { id: 'summarize', label: 'Summarize', hint: 'Get the key points quickly' },
  { id: 'translate', label: 'Translate', hint: 'Translate into another language' },
];
const TONES = ['Friendly', 'Professional', 'Casual', 'Polite'];
const API_URL = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : process.env.EXPO_PUBLIC_API_URL;

export default function App() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [authMode, setAuthMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [mode, setMode] = useState('reply');
  const [tone, setTone] = useState('Friendly');
  const [message, setMessage] = useState('');
  const [targetLanguage, setTargetLanguage] = useState('English');
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [gmailConnected, setGmailConnected] = useState(false);
  const [gmailAddress, setGmailAddress] = useState('');
  const [gmailBusy, setGmailBusy] = useState(false);
  const [gmailTo, setGmailTo] = useState('');
  const [gmailSubject, setGmailSubject] = useState('Quick reply');
  const [gmailNotice, setGmailNotice] = useState('');
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntent();

  useEffect(() => {
    const incomingText = shareIntent?.text?.trim();
    if (hasShareIntent && incomingText) {
      setMessage(incomingText.slice(0, 4000));
      setMode('reply');
      setResult('');
      setError('');
      resetShareIntent();
    }
  }, [hasShareIntent, shareIntent, resetShareIntent]);

  useEffect(() => {
    restoreSession().then(setSession).catch(() => setSession(null)).finally(() => setAuthReady(true));
  }, []);

  const selectedMode = useMemo(() => MODES.find(item => item.id === mode), [mode]);

  async function refreshGmailStatus(activeSession = session) {
    if (!activeSession?.access_token || !API_URL) return;
    try {
      const response = await fetch(API_URL.replace(/\/$/, '') + '/api/gmail/status', {
        headers: { Authorization: 'Bearer ' + activeSession.access_token }
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setGmailConnected(Boolean(data.connected));
        setGmailAddress(data.email || '');
      }
    } catch { /* Keep the last known connection status if offline. */ }
  }

  useEffect(() => {
    if (!session) { setGmailConnected(false); setGmailAddress(''); return; }
    refreshGmailStatus(session);
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refreshGmailStatus(session);
    });
    return () => subscription.remove();
  }, [session]);
  
  async function connectGmail() {
    if (!session?.access_token || !API_URL) return;
    setGmailBusy(true); setGmailNotice('');
    try {
      const returnTo = Platform.OS === 'web' && typeof window !== 'undefined'
        ? window.location.origin + '/?gmail=connected'
        : 'snapreplyai://gmail-connected';
      const response = await fetch(API_URL.replace(/\/$/, '') + '/api/gmail/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token },
        body: JSON.stringify({ returnTo })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.authorizationUrl) throw new Error(data.error || 'Could not start Gmail connection.');
      await Linking.openURL(data.authorizationUrl);
      setGmailNotice('Complete Google permission in your browser, then return to SnapReply AI.');
    } catch (e) {
      setGmailNotice(e.message || 'Gmail connection could not be started.');
    } finally { setGmailBusy(false); }
  }

  async function createGmailDraft() {
    if (!result || !session?.access_token || !API_URL) return;
    setGmailBusy(true); setGmailNotice('');
    try {
      const response = await fetch(API_URL.replace(/\/$/, '') + '/api/gmail/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token },
        body: JSON.stringify({ to: gmailTo.trim(), subject: gmailSubject.trim(), body: result })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not create Gmail draft.');
      setGmailNotice('Draft saved in ' + (gmailAddress || 'your Gmail') + '. It has not been sent.');
      Alert.alert('Gmail draft created', 'Your message is saved as a draft. Open Gmail to review and send it.');
    } catch (e) { setGmailNotice(e.message || 'Gmail draft could not be created.'); }
    finally { setGmailBusy(false); }
  }

  async function handleAuth() {
    if (!email.trim() || !password) { setAuthError('Enter your email and password.'); return; }
    if (password.length < 8) { setAuthError('Use a password with at least 8 characters.'); return; }
    setAuthBusy(true); setAuthError('');
    try {
      if (authMode === 'signup') {
        const result = await signUp(email, password);
        if (result.session) setSession(result.session);
        else setAuthError('Account created. Check your email to confirm it, then sign in here.');
      } else {
        setSession(await signIn(email, password));
      }
    } catch (e) { setAuthError(e.message || 'Could not sign in. Please try again.'); }
    finally { setAuthBusy(false); }
  }

  async function handleSignOut() {
    await signOut();
    setSession(null); setResult(''); setMessage('');
  }

  async function generate() {
    const cleanMessage = message.trim();
    if (!cleanMessage) { Alert.alert('Add a message', 'Paste or type a message first.'); return; }
    if (!API_URL) { Alert.alert('Setup needed', 'The secure AI service is not connected yet. Your message has not been sent anywhere.'); return; }
    setLoading(true); setError(''); setResult('');
    try {
      let activeSession = session;
      if (!activeSession || !activeSession.access_token) throw new Error('Please sign in again.');
      const response = await fetch(API_URL.replace(/\/$/, '') + '/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + activeSession.access_token },
        body: JSON.stringify({ mode, tone, message: cleanMessage, targetLanguage }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) {
        const renewed = await restoreSession();
        if (!renewed) { setSession(null); throw new Error('Your session expired. Please sign in again.'); }
        setSession(renewed);
        const retry = await fetch(API_URL.replace(/\/$/, '') + '/api/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + renewed.access_token },
          body: JSON.stringify({ mode, tone, message: cleanMessage, targetLanguage }),
        });
        const retryData = await retry.json().catch(() => ({}));
        if (!retry.ok) throw new Error(retryData.error || 'Could not generate a result.');
        if (typeof retryData.result !== 'string') throw new Error('The AI service returned an empty response.');
        setResult(retryData.result.trim()); return;
      }
      if (!response.ok) throw new Error(data.error || 'Could not generate a result. Please try again.');
      if (typeof data.result !== 'string') throw new Error('The AI service returned an empty response.');
      setResult(data.result.trim());
    } catch (e) { setError(e.message || 'Something went wrong. Please try again.'); }
    finally { setLoading(false); }
  }

  async function copyResult() {
    if (!result) return;
    await Clipboard.setStringAsync(result);
    Alert.alert('Copied', 'Your result is on the clipboard.');
  }

  async function shareReply() {
    if (!result) return;
    try { await Share.share({ title: 'SnapReply AI reply', message: result }); }
    catch (e) { Alert.alert('Sharing unavailable', 'Please copy the reply and paste it into your messaging app.'); }
  }

  async function openReplyTarget(target) {
    if (!result) return;
    const body = encodeURIComponent(result);
    const urls = {
      whatsapp: `https://wa.me/?text=${body}`,
      email: `mailto:?subject=${encodeURIComponent('Reply')}&body=${body}`,
      sms: `sms:?body=${body}`,
    };
    try { await Linking.openURL(urls[target]); }
    catch (e) { Alert.alert('App unavailable', 'That app could not be opened. Use Share reply to choose another app.'); }
  }

  if (!authReady) {
    return <SafeAreaView style={s.safe}><View style={s.center}><ActivityIndicator size="large" color="#6D3BE8" /><Text style={s.subtitle}>Loading your secure session…</Text></View></SafeAreaView>;
  }

  if (!session) {
    return (
      <SafeAreaView style={s.safe}>
        <KeyboardAvoidingView style={s.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={s.authContainer} keyboardShouldPersistTaps="handled">
            <View style={s.logo}><Text style={s.logoText}>✦</Text></View>
            <Text style={s.brandAuth}>SnapReply <Text style={s.brandAccent}>AI</Text></Text>
            <Text style={s.title}>{authMode === 'signin' ? 'Welcome back.' : 'Create your account.'}</Text>
            <Text style={s.subtitle}>Sign in securely to use your personal AI writing assistant.</Text>
            <View style={s.card}>
              <Text style={s.label}>EMAIL ADDRESS</Text>
              <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="you@example.com" placeholderTextColor="#9A94A8" style={s.languageInput} />
              <Text style={[s.label,{marginTop:16}]}>PASSWORD</Text>
              <TextInput value={password} onChangeText={setPassword} secureTextEntry autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'} placeholder="At least 8 characters" placeholderTextColor="#9A94A8" style={s.languageInput} />
              {authError ? <Text style={s.errorText}>{authError}</Text> : null}
              <TouchableOpacity style={s.generate} onPress={handleAuth} disabled={authBusy}>
                {authBusy ? <ActivityIndicator color="#fff" /> : <Text style={s.generateText}>{authMode === 'signin' ? 'Sign in' : 'Create account'}</Text>}
              </TouchableOpacity>
              <TouchableOpacity onPress={() => {setAuthMode(authMode === 'signin' ? 'signup' : 'signin');setAuthError('');}} style={s.switchAuth}>
                <Text style={s.switchText}>{authMode === 'signin' ? "New here? Create an account" : 'Already have an account? Sign in'}</Text>
              </TouchableOpacity>
            </View>
            <Text style={s.privacy}>Your session is stored securely on this device. Never share your password or verification codes.</Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView style={s.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
          <View style={s.topbar}>
            <View style={s.logo}><Text style={s.logoText}>✦</Text></View>
            <Text style={s.brand}>SnapReply <Text style={s.brandAccent}>AI</Text></Text>
            <TouchableOpacity onPress={handleSignOut} style={s.signOut}><Text style={s.signOutText}>Sign out</Text></TouchableOpacity>
          </View>
          <Text style={s.eyebrow}>COMMUNICATE WITH CONFIDENCE</Text>
          <Text style={s.title}>Your messages.{ '\n' }<Text style={s.titleAccent}>Better responses.</Text></Text>
          <Text style={s.subtitle}>Write clearly, understand faster, and find the right words.</Text>
          <View style={s.welcomeRow}><View><Text style={s.welcomeTitle}>Ready when you are</Text><Text style={s.welcomeSub}>Your personal communication copilot</Text></View><View style={s.onlineDot}><View style={s.onlineDotInner}/><Text style={s.onlineText}>READY</Text></View></View>
          <View style={s.card}>
            <Text style={s.label}>GMAIL DRAFTS</Text>
            {gmailConnected ? (
              <>
                <Text style={s.welcomeSub}>Connected: {gmailAddress}</Text>
                <TouchableOpacity style={[s.generate,{marginTop:10}]} onPress={connectGmail} disabled={gmailBusy}>{gmailBusy ? <ActivityIndicator color="#fff"/> : <Text style={s.generateText}>Refresh Gmail permissions</Text>}</TouchableOpacity>
                <Text style={s.privacy}>Google previously connected without draft permission. Tap above and approve the requested Gmail compose permission.</Text>
                <TextInput value={gmailTo} onChangeText={setGmailTo} keyboardType="email-address" autoCapitalize="none" placeholder="Recipient email (optional)" placeholderTextColor="#9A94A8" style={s.languageInput}/>
                <TextInput value={gmailSubject} onChangeText={setGmailSubject} placeholder="Email subject" placeholderTextColor="#9A94A8" style={s.languageInput}/>
                <Text style={s.privacy}>Generate a reply, then save it as a Gmail draft. SnapReply will not send it.</Text>
                {result ? <TouchableOpacity style={s.generate} onPress={createGmailDraft} disabled={gmailBusy}>{gmailBusy ? <ActivityIndicator color="#fff"/> : <Text style={s.generateText}>Save result as Gmail draft</Text>}</TouchableOpacity> : null}
              </>
            ) : (
              <TouchableOpacity style={s.generate} onPress={connectGmail} disabled={gmailBusy}>{gmailBusy ? <ActivityIndicator color="#fff"/> : <Text style={s.generateText}>Connect Gmail securely</Text>}</TouchableOpacity>
            )}
            {gmailNotice ? <Text style={s.destinationNote}>{gmailNotice}</Text> : null}
            <Text style={s.privacy}>Draft-only permission. SnapReply cannot send email with this connection.</Text>
          </View>
          <View style={s.importCard}>
            <Text style={s.importTitle}>↗  Reply to a message from any app</Text>
            <Text style={s.importHint}>In WhatsApp, Gmail, Messages or another app, tap Share and choose SnapReply AI. Your shared text will appear here automatically.</Text>
          </View>
          <View style={s.card}>
            <Text style={s.label}>WHAT WOULD YOU LIKE TO DO?</Text>
            <View style={s.modeGrid}>
              {MODES.map(item => <TouchableOpacity key={item.id} onPress={() => {setMode(item.id);setResult('');setError('');}} style={[s.mode,mode===item.id&&s.modeSelected]}><Text style={[s.modeTitle,mode===item.id&&s.modeTitleSelected]}>{item.label}</Text><Text style={[s.modeHint,mode===item.id&&s.modeHintSelected]}>{item.hint}</Text></TouchableOpacity>)}
            </View>
            <View style={s.sectionHead}><Text style={s.label}>YOUR MESSAGE</Text><View style={s.counterGroup}>{message.length>0?<TouchableOpacity onPress={()=>{setMessage('');setResult('');setError('');}}><Text style={s.clearText}>Clear</Text></TouchableOpacity>:null}<Text style={s.counter}>{message.length}/4000</Text></View></View>
            <TextInput value={message} onChangeText={v=>{setMessage(v.slice(0,4000));setError('');}} placeholder="Paste a message or type what you want help with…" placeholderTextColor="#9A94A8" multiline maxLength={4000} style={s.input} textAlignVertical="top" accessibilityLabel="Message to process" />
            {!message?<View style={s.examples}><Text style={s.exampleLabel}>TRY AN EXAMPLE</Text><View style={s.exampleRow}><TouchableOpacity style={s.exampleChip} onPress={()=>setMessage("Hey, just checking if we're still on for tomorrow?")}><Text style={s.exampleText}>Casual check-in</Text></TouchableOpacity><TouchableOpacity style={s.exampleChip} onPress={()=>setMessage("Thank you for the update. I'll review this and get back to you shortly.")}><Text style={s.exampleText}>Work message</Text></TouchableOpacity></View></View>:null}
            {mode==='translate'&&<View style={s.languageWrap}><Text style={s.label}>TRANSLATE TO</Text><TextInput value={targetLanguage} onChangeText={setTargetLanguage} placeholder="e.g. Hindi, Spanish, French" placeholderTextColor="#9A94A8" style={s.languageInput} maxLength={40}/></View>}
            <Text style={s.label}>RESPONSE TONE</Text>
            <View style={s.tones}>{TONES.map(item=><TouchableOpacity key={item} onPress={()=>setTone(item)} style={[s.tone,tone===item&&s.toneSelected]}><Text style={[s.toneText,tone===item&&s.toneTextSelected]}>{item}</Text></TouchableOpacity>)}</View>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Generate with SnapReply AI" style={[s.generate,loading&&s.generateDisabled]} onPress={generate} disabled={loading}>{loading?<><ActivityIndicator color="#fff"/><Text style={s.generateText}>  Thinking…</Text></>:<Text style={s.generateText}>✦  {mode==='reply'?'Generate reply':mode==='explain'?'Explain message':mode==='summarize'?'Summarize message':'Translate message'}</Text>}</TouchableOpacity>
            <Text style={s.privacy}>Your text is sent only when you tap the button.</Text>
          </View>
          {error?<View style={s.errorBox}><Text style={s.errorText}>{error}</Text></View>:null}
          {result?<View style={s.resultCard}><View style={s.resultHeader}><View><Text style={s.label}>YOUR RESULT</Text><Text style={s.resultCaption}>A clearer way to say it</Text></View><Text style={s.resultTag}>✓ READY</Text></View><Text style={s.resultText}>{result}</Text><View style={s.resultActions}>
            <TouchableOpacity onPress={shareReply} style={s.shareButton}><Text style={s.shareButtonText}>↗  Share reply</Text></TouchableOpacity>
            <TouchableOpacity onPress={copyResult} style={s.copyButton}><Text style={s.copyText}>▢  Copy</Text></TouchableOpacity>
            <TouchableOpacity onPress={generate} disabled={loading} style={s.regenerateButton}><Text style={s.regenerateText}>↻</Text></TouchableOpacity>
          </View>
          <Text style={s.label}>OPEN READY-TO-SEND REPLY IN</Text>
          <View style={s.destinationRow}>
            <TouchableOpacity onPress={() => openReplyTarget('whatsapp')} style={s.destinationButton}><Text style={s.destinationText}>WhatsApp</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => openReplyTarget('email')} style={s.destinationButton}><Text style={s.destinationText}>Email</Text></TouchableOpacity>
            <TouchableOpacity onPress={() => openReplyTarget('sms')} style={s.destinationButton}><Text style={s.destinationText}>SMS</Text></TouchableOpacity>
          </View>
          <Text style={s.destinationNote}>Review the message in the other app and tap Send yourself.</Text></View>:null}
          <Text style={s.footer}>Made to make every message better.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:'#F8F7FC'},center:{flex:1,alignItems:'center',justifyContent:'center'},
 authContainer:{flexGrow:1,justifyContent:'center',padding:24,maxWidth:520,width:'100%',alignSelf:'center'},
 container:{padding:20,paddingTop:18,paddingBottom:36,maxWidth:720,width:'100%',alignSelf:'center'},
 topbar:{flexDirection:'row',alignItems:'center',marginBottom:34},logo:{width:44,height:44,borderRadius:14,backgroundColor:'#6D3BE8',alignItems:'center',justifyContent:'center'},
 logoText:{color:'#fff',fontSize:24,fontWeight:'800'},brand:{color:'#211936',fontSize:20,fontWeight:'800',marginLeft:10},brandAuth:{color:'#211936',fontSize:25,fontWeight:'900',marginTop:15,marginBottom:30},
 brandAccent:{color:'#7548E8'},signOut:{marginLeft:'auto',padding:9},signOutText:{color:'#7048D2',fontWeight:'800',fontSize:12},
 eyebrow:{fontSize:10,fontWeight:'800',letterSpacing:1.7,color:'#7957C8',marginBottom:10},title:{fontSize:32,lineHeight:40,fontWeight:'900',color:'#211936',letterSpacing:-1,marginTop:22},
 titleAccent:{color:'#7548E8'},subtitle:{fontSize:15,lineHeight:23,color:'#777184',marginTop:10,marginBottom:18,maxWidth:440},
 welcomeRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:'#211936',borderRadius:17,padding:15,marginBottom:16},welcomeTitle:{color:'#fff',fontSize:14,fontWeight:'900'},welcomeSub:{color:'#C9C1D8',fontSize:11,marginTop:4},onlineDot:{flexDirection:'row',alignItems:'center',backgroundColor:'#34294A',paddingHorizontal:10,paddingVertical:7,borderRadius:20,gap:6},onlineDotInner:{width:7,height:7,borderRadius:4,backgroundColor:'#62D49A'},onlineText:{fontSize:9,fontWeight:'900',color:'#D9D2E7',letterSpacing:1},
 card:{backgroundColor:'#fff',borderRadius:22,padding:18,borderWidth:1,borderColor:'#EEEAF5',shadowColor:'#26164A',shadowOpacity:0.05,shadowRadius:18,elevation:2},
 label:{fontSize:10,fontWeight:'900',letterSpacing:1.1,color:'#81798F',marginBottom:11},modeGrid:{flexDirection:'row',flexWrap:'wrap',gap:9,marginBottom:23},
 mode:{width:'48%',flexGrow:1,minHeight:75,padding:12,borderRadius:13,backgroundColor:'#F7F5FA',borderWidth:1,borderColor:'#F0EDF5'},
 modeSelected:{backgroundColor:'#F1EBFF',borderColor:'#9B7AEF'},modeTitle:{color:'#403750',fontWeight:'800',fontSize:13,marginBottom:5},
 modeTitleSelected:{color:'#6335D3'},modeHint:{color:'#898294',fontSize:10,lineHeight:15},modeHintSelected:{color:'#7359B2'},
 sectionHead:{flexDirection:'row',justifyContent:'space-between'},counterGroup:{flexDirection:'row',alignItems:'center',gap:12},clearText:{color:'#7048D2',fontSize:10,fontWeight:'800',marginBottom:11},counter:{color:'#A39CAD',fontSize:10,marginBottom:11},
 examples:{marginTop:-8,marginBottom:18},exampleLabel:{fontSize:9,fontWeight:'900',letterSpacing:1,color:'#A39CAD',marginBottom:9},exampleRow:{flexDirection:'row',flexWrap:'wrap',gap:7},exampleChip:{borderWidth:1,borderColor:'#E8E2F0',borderRadius:20,paddingHorizontal:11,paddingVertical:8,backgroundColor:'#fff'},exampleText:{fontSize:10,color:'#655B78',fontWeight:'700'},
 input:{minHeight:135,backgroundColor:'#FBFAFD',borderColor:'#EAE5F1',borderWidth:1,borderRadius:14,padding:14,fontSize:14,lineHeight:21,color:'#29213A',marginBottom:20},
 languageWrap:{marginBottom:18},languageInput:{backgroundColor:'#FBFAFD',borderColor:'#EAE5F1',borderWidth:1,borderRadius:12,padding:13,color:'#29213A',marginBottom:4},
 tones:{flexDirection:'row',flexWrap:'wrap',gap:8,marginBottom:21},tone:{borderWidth:1,borderColor:'#E8E2F0',borderRadius:24,paddingVertical:9,paddingHorizontal:14},
 toneSelected:{borderColor:'#8059E5',backgroundColor:'#F2EDFF'},toneText:{color:'#6D657A',fontSize:12,fontWeight:'600'},toneTextSelected:{color:'#6335D3',fontWeight:'800'},
 generate:{minHeight:52,backgroundColor:'#6D3BE8',borderRadius:14,alignItems:'center',justifyContent:'center',marginTop:16},
 generateDisabled:{opacity:0.7},generateText:{color:'#fff',fontWeight:'900',fontSize:15},privacy:{textAlign:'center',color:'#9B95A5',fontSize:10,lineHeight:15,marginTop:12},
 errorBox:{backgroundColor:'#FFF0F0',borderColor:'#F4CCCC',borderWidth:1,borderRadius:12,padding:13,marginTop:15},errorText:{color:'#A52A2A',fontSize:13,lineHeight:19,marginTop:10},
 resultCard:{backgroundColor:'#fff',borderRadius:20,padding:18,borderWidth:1,borderColor:'#EAE4F5',marginTop:18},resultHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
 resultTag:{color:'#32845A',backgroundColor:'#EAF8F0',fontSize:9,fontWeight:'900',borderRadius:20,paddingHorizontal:9,paddingVertical:5,overflow:'hidden'},
 resultCaption:{color:'#A39CAD',fontSize:10,marginTop:-5,marginBottom:8},resultText:{color:'#30283E',fontSize:15,lineHeight:24,marginTop:4,backgroundColor:'#FBFAFD',borderRadius:14,padding:14},resultActions:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:9,marginTop:16,marginBottom:20},
 regenerateButton:{width:40,height:40,borderRadius:12,backgroundColor:'#F4F0FC',alignItems:'center',justifyContent:'center',marginLeft:'auto'},regenerateText:{fontSize:19,color:'#6335D3',fontWeight:'900'},shareButton:{backgroundColor:'#6D3BE8',paddingHorizontal:15,paddingVertical:11,borderRadius:10},shareButtonText:{color:'#fff',fontWeight:'800',fontSize:12},copyButton:{alignSelf:'flex-start',backgroundColor:'#F1EBFF',paddingHorizontal:14,paddingVertical:11,borderRadius:10},
 copyText:{color:'#6335D3',fontWeight:'800',fontSize:12},destinationRow:{flexDirection:'row',flexWrap:'wrap',gap:8},destinationButton:{backgroundColor:'#F4F0FC',borderWidth:1,borderColor:'#E6DDF8',paddingHorizontal:14,paddingVertical:10,borderRadius:10},destinationText:{color:'#6335D3',fontWeight:'800',fontSize:12},destinationNote:{color:'#9B95A5',fontSize:10,lineHeight:15,marginTop:9},importCard:{backgroundColor:'#F0EBFF',borderColor:'#DED3FF',borderWidth:1,borderRadius:16,padding:15,marginBottom:16},importTitle:{color:'#6335D3',fontWeight:'900',fontSize:13,marginBottom:6},importHint:{color:'#655B78',fontSize:11,lineHeight:17},footer:{textAlign:'center',color:'#AAA3B5',fontSize:11,marginTop:24},
 switchAuth:{alignItems:'center',padding:15},switchText:{color:'#6335D3',fontWeight:'800',fontSize:12}
});
