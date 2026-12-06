import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

async function readStoredSession() {
  if (Platform.OS === 'web') return window.localStorage.getItem(SESSION_KEY);
  return SecureStore.getItemAsync(SESSION_KEY);
}
async function writeStoredSession(value) {
  if (Platform.OS === 'web') { window.localStorage.setItem(SESSION_KEY, value); return; }
  return SecureStore.setItemAsync(SESSION_KEY, value);
}
async function removeStoredSession() {
  if (Platform.OS === 'web') { window.localStorage.removeItem(SESSION_KEY); return; }
  return SecureStore.deleteItemAsync(SESSION_KEY);
}

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const SESSION_KEY = 'snapreply_supabase_session';

function config() {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    throw new Error('Sign-in is not configured yet. Add the Supabase URL and publishable key to the app environment.');
  }
  return { url: SUPABASE_URL.replace(/\/$/, ''), key: SUPABASE_KEY };
}

async function authRequest(path, body) {
  const { url, key } = config();
  const response = await fetch(url + '/auth/v1/' + path, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data.msg || data.message || data.error_description || data.error;
    throw new Error(message || 'Authentication failed. Please try again.');
  }
  return data;
}

async function saveSession(session) {
  if (!session || !session.access_token || !session.refresh_token) return null;
  const stored = { ...session, expires_at: session.expires_at || Math.floor(Date.now() / 1000) + (session.expires_in || 3600) };
  await writeStoredSession(JSON.stringify(stored));
  return stored;
}

export async function signUp(email, password) {
  const data = await authRequest('signup', { email: email.trim().toLowerCase(), password });
  if (data.access_token) {
    return { session: await saveSession(data), confirmationRequired: false };
  }
  return { session: null, confirmationRequired: true };
}

export async function signIn(email, password) {
  const data = await authRequest('token?grant_type=password', { email: email.trim().toLowerCase(), password });
  return saveSession(data);
}

export async function restoreSession() {
  const raw = await readStoredSession();
  if (!raw) return null;
  let session;
  try { session = JSON.parse(raw); } catch { await removeStoredSession(); return null; }
  if (session.expires_at && session.expires_at * 1000 > Date.now() + 60000) return session;
  if (!session.refresh_token) { await signOut(); return null; }
  try {
    const refreshed = await authRequest('token?grant_type=refresh_token', { refresh_token: session.refresh_token });
    return saveSession(refreshed);
  } catch {
    await signOut();
    return null;
  }
}

export async function signOut() {
  const raw = await SecureStore.getItemAsync(SESSION_KEY);
  await SecureStore.deleteItemAsync(SESSION_KEY);
  if (!raw) return;
  try {
    const session = JSON.parse(raw);
    if (session.access_token) {
      const { url, key } = config();
      await fetch(url + '/auth/v1/logout', {
        method: 'POST',
        headers: { apikey: key, Authorization: 'Bearer ' + session.access_token },
      });
    }
  } catch { /* Local session is already cleared. */ }
}
