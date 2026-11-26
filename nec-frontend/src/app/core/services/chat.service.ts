import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AssistantLanguage } from './speech.service';

export interface Message {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  source?: 'local' | 'gemini' | 'fallback' | 'welcome';
  matchedQuestion?: string;
  matchedFaqId?: number;
  language?: AssistantLanguage;
}

export interface ChatResponse {
  answer: string;
  source: string;
  matched_question?: string;
  matched_faq_id?: number;
  language?: AssistantLanguage;
}

export interface VoiceChatResponse extends ChatResponse {
  transcript: string;
}

export interface SaveHistoryResponse {
  session_id: number;
  messages_saved: number;
}

export interface HistoryItem {
  role: 'user' | 'model';
  content: string;
}

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly BASE = environment.fastApiUrl;

  constructor(private http: HttpClient) {}

  sendMessage(message: string, history: HistoryItem[], language: string = 'auto'): Observable<ChatResponse> {
    return this.http.post<ChatResponse>(`${this.BASE}/api/chat`, { message, history, language });
  }

  sendVoiceAudio(audioBlob: Blob, history: HistoryItem[]): Observable<VoiceChatResponse> {
    const form = new FormData();
    const ext = audioBlob.type.includes('ogg') ? 'ogg' : (audioBlob.type.includes('mp4') ? 'm4a' : 'webm');
    form.append('audio', audioBlob, `recording.${ext}`);
    form.append('history', JSON.stringify(history));
    return this.http.post<VoiceChatResponse>(`${this.BASE}/api/voice-chat`, form);
  }

  saveHistory(
    isGuest: boolean,
    messages: Partial<Message>[],
    userId?: number | null,
    sessionId?: number | null
  ): Observable<SaveHistoryResponse> {
    return this.http.post<SaveHistoryResponse>(`${this.BASE}/api/chat/history`, {
      session_id: sessionId ?? null,
      is_guest: isGuest,
      user_id: userId ?? null,
      messages: messages.map(m => ({
        sender: m.sender === 'user' ? 'USER' : 'ASSISTANT',
        text: m.text,
        source: (m.source ?? '').toUpperCase() || null,
        matched_faq_id: m.matchedFaqId ?? null
      }))
    });
  }

  makeWelcomeMessage(): Message {
    return {
      id: 'welcome-1',
      sender: 'assistant',
      text: "Hello! Welcome to Narasaraopeta Engineering College (NEC) AI Voice Assistant. I can assist you with anything related to admissions, branch choices, fee structures, eligibilities, or quota options. Tap the mic to speak or look through our Suggested FAQs!",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      source: 'welcome'
    };
  }
}
