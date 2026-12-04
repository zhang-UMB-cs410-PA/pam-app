import { File } from 'expo-file-system';
import { fetch as expoFetch } from 'expo/fetch';
import { Platform } from 'react-native';

const AGENT_URL = process.env.EXPO_PUBLIC_PAM_AGENT_URL ?? 'http://localhost:8787';

export type Reminder = { id: number; message: string };

async function post<T>(path: string, body?: object): Promise<T> {
  const response = await fetch(`${AGENT_URL}${path}`, {
    method: 'POST',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) throw new Error(`PAM agent ${response.status}`);
  return response.status === 204 ? (undefined as T) : response.json();
}

export async function sendMessage(text: string): Promise<string> {
  const { reply } = await post<{ reply: string }>('/chat', { text });
  return reply;
}

export type VoiceReply = { transcript: string; reply: string };

// Uploads a finished recording; the agent transcribes it and answers in text.
export async function sendVoice(recordingUri: string): Promise<VoiceReply> {
  const form = new FormData();
  // Replies are shown, not spoken, so skip the agent's text-to-speech step.
  form.append('speak', 'false');
  if (Platform.OS === 'web') {
    // On web the recorder hands back a blob: URL. Chrome, Edge and Firefox record WebM;
    // Safari may record MP4 instead, and the transcriber goes by the file extension.
    const blob = await (await fetch(recordingUri)).blob();
    form.append('audio', blob, blob.type.includes('mp4') ? 'voice.m4a' : 'voice.webm');
  } else {
    // Use Expo's File implementation for native audio uploads.
    const audioFile = new File(recordingUri);
    form.append('audio', audioFile);
  }

  const response = await expoFetch(`${AGENT_URL}/voice`, {
    method: 'POST',
    body: form,
  });
  if (!response.ok) throw new Error(`PAM agent ${response.status}`);
  return response.json();
}

export async function takeDueReminders(): Promise<Reminder[]> {
  const { reminders } = await post<{ reminders: Reminder[] }>('/reminders/due');
  return reminders;
}

export async function ackReminder(id: number): Promise<void> {
  await post(`/reminders/${id}/ack`);
}
