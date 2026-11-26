import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SpeechService } from '../../core/services/speech.service';
import { ChatService, HistoryItem } from '../../core/services/chat.service';
import { AuthService } from '../../core/services/auth.service';
import { SessionStateService } from '../../core/services/session-state.service';

type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error';

@Component({
  selector: 'app-voice-dashboard',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="voice-dashboard-container">
      <!-- Info / Intro -->
      <div class="info-header">
        <h2>Voice-Only Assistant</h2>
        <p>Speak naturally in English, Telugu, Hindi, or Japanese — the assistant detects your language and replies in voice automatically.</p>
      </div>

      <!-- Main Visualizer Area -->
      <div class="interactive-area">
        <!-- Ambient Background Glow -->
        <div class="glow-ring" [class]="state"></div>

        <!-- Waveform visualizer -->
        <div class="visualizer-bars" [class.active]="state === 'listening' || state === 'speaking'">
          <div class="bar" *ngFor="let b of bars; let i = index"
               [style.animation-delay]="(i * 0.06) + 's'"
               [class]="state"></div>
        </div>

        <!-- Big Mic Button -->
        <button class="voice-btn" 
                [class]="state" 
                [disabled]="!micSupported"
                (click)="onMicClick()"
                [title]="micSupported ? 'Tap to speak' : 'Microphone not supported'">
          <div class="voice-btn-inner">
            <!-- Mic icon -->
            <svg *ngIf="state === 'idle' || state === 'error'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
              <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
              <line x1="12" y1="19" x2="12" y2="23"/>
              <line x1="8"  y1="23" x2="16" y2="23"/>
            </svg>
            <!-- Listening / Stop icon -->
            <svg *ngIf="state === 'listening'" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="6" width="12" height="12" rx="2"/>
            </svg>
            <!-- Thinking spinner -->
            <div *ngIf="state === 'thinking'" class="thinking-spinner"></div>
            <!-- Speaking waveform or speaker icon -->
            <svg *ngIf="state === 'speaking'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
            </svg>
          </div>
        </button>

        <!-- Status Label -->
        <div class="status-box">
          <span class="status-label" [class]="state">{{ statusText }}</span>
          <p class="transcript-box" *ngIf="transcript">
            <span class="bubble-speech">"{{ transcript }}"</span>
          </p>
          <div class="reply-preview" *ngIf="lastReply">
            <span class="reply-badge" [class]="'badge-' + lastSource">{{ lastSource === 'local' ? '✓ FAQ' : (lastSource === 'gemini' ? '✦ AI' : '⚡ Offline') }}</span>
            <p>{{ lastReply }}</p>
          </div>
          <p class="error-box" *ngIf="state === 'error' && errorMessage">
            ⚠️ {{ errorMessage }}
          </p>
        </div>
      </div>

      <!-- Quick Action Controls -->
      <div class="dashboard-controls">
        <button class="ctrl-btn handsfree-btn" [class.active]="handsFree" (click)="toggleHandsFree()">
          <span class="icon">🔁</span>
          {{ handsFree ? 'Hands-Free: ON' : 'Hands-Free: OFF' }}
        </button>

        <button class="ctrl-btn mute-btn" [class.muted]="muted" (click)="toggleMute()">
          <span class="icon">{{ muted ? '🔇' : '🔊' }}</span>
          {{ muted ? 'Muted' : 'Voice Enabled' }}
        </button>

        <button class="ctrl-btn reset-btn" (click)="resetAll()" [disabled]="state === 'idle' && !chatHistory.length && !transcript">
          <span class="icon">🔄</span>
          New Voice Chat
        </button>
      </div>
    </div>
  `,
  styles: [`
    .voice-dashboard-container {
      display: flex; flex-direction: column; align-items: center; justify-content: space-between;
      height: 100%; padding: 2rem; box-sizing: border-box;
      background: transparent; overflow: hidden;
    }

    .info-header { text-align: center; max-width: 520px; margin-bottom: 1rem; }
    .info-header h2 { font-size: 1.25rem; font-weight: 800; color: white; margin: 0 0 0.4rem; }
    .info-header p  { font-size: 0.85rem; color: #64748b; line-height: 1.5; margin: 0; }

    /* Interactive visual area */
    .interactive-area {
      flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
      position: relative; width: 100%; max-width: 500px;
    }

    /* Glowing ambient ring behind the button */
    .glow-ring {
      position: absolute; width: 140px; height: 140px; border-radius: 50%;
      filter: blur(24px); opacity: 0.15; transition: all 0.5s ease;
      z-index: 0; pointer-events: none;
    }
    .glow-ring.idle      { background: #6366f1; }
    .glow-ring.listening { background: #ef4444; opacity: 0.35; width: 180px; height: 180px; }
    .glow-ring.thinking  { background: #a855f7; opacity: 0.25; }
    .glow-ring.speaking  { background: #10b981; opacity: 0.35; width: 170px; height: 170px; }
    .glow-ring.error     { background: #ef4444; }

    /* Main Voice Button */
    .voice-btn {
      position: relative; z-index: 10;
      width: 100px; height: 100px; border-radius: 50%; border: none;
      background: linear-gradient(135deg, #1e1b4b 0%, #0f172a 100%);
      padding: 3px; cursor: pointer; transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      box-shadow: 0 10px 30px rgba(0,0,0,0.5), 0 0 0 1px rgba(99,102,241,0.15);
      margin-bottom: 2rem;
    }
    .voice-btn:hover:not(:disabled) {
      transform: scale(1.06);
      box-shadow: 0 15px 35px rgba(0,0,0,0.6), 0 0 0 2px rgba(99,102,241,0.3);
    }
    .voice-btn:disabled { opacity: 0.4; cursor: not-allowed; }

    .voice-btn-inner {
      width: 100%; height: 100%; border-radius: 50%;
      background: #0f172a; display: flex; align-items: center; justify-content: center;
      transition: background 0.3s;
    }
    .voice-btn-inner svg { width: 2rem; height: 2rem; color: #818cf8; transition: all 0.3s; }

    /* Active States */
    .voice-btn.listening {
      animation: button-pulse-listening 1.4s infinite alternate;
    }
    .voice-btn.listening .voice-btn-inner { background: #ef4444; }
    .voice-btn.listening svg { color: white; }

    .voice-btn.speaking {
      animation: button-pulse-speaking 1.4s infinite alternate;
    }
    .voice-btn.speaking .voice-btn-inner { background: #10b981; }
    .voice-btn.speaking svg { color: white; }

    @keyframes button-pulse-listening {
      0% { box-shadow: 0 0 0 0 rgba(239,68,68,0.5); }
      100% { box-shadow: 0 0 0 16px rgba(239,68,68,0); }
    }
    @keyframes button-pulse-speaking {
      0% { box-shadow: 0 0 0 0 rgba(16,185,129,0.5); }
      100% { box-shadow: 0 0 0 16px rgba(16,185,129,0); }
    }

    /* Thinking spinner */
    .thinking-spinner {
      width: 2.2rem; height: 2.2rem;
      border: 3px solid rgba(139,92,246,0.25);
      border-top-color: #a855f7; border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }

    /* Sound waveform visualizer */
    .visualizer-bars {
      display: flex; gap: 4px; height: 40px; align-items: center;
      position: absolute; top: 15%; pointer-events: none; opacity: 0;
      transition: opacity 0.3s ease;
    }
    .visualizer-bars.active { opacity: 1; }
    .bar {
      width: 4px; height: 6px; border-radius: 2px; background: rgba(99,102,241,0.2);
    }
    .visualizer-bars.active .bar.listening {
      background: #f87171;
      animation: wave-play 0.7s infinite alternate ease-in-out;
    }
    .visualizer-bars.active .bar.speaking {
      background: #34d399;
      animation: wave-play 0.7s infinite alternate ease-in-out;
    }
    @keyframes wave-play {
      from { height: 6px; }
      to   { height: 38px; }
    }
    .bar:nth-child(odd) { animation-delay: 0.1s !important; }
    .bar:nth-child(even) { animation-delay: 0.25s !important; }

    /* Status text boxes */
    .status-box { text-align: center; min-height: 90px; max-width: 480px; z-index: 10; }
    .status-label {
      font-size: 0.85rem; font-weight: 800; letter-spacing: 0.08em;
      text-transform: uppercase; color: #475569; transition: color 0.3s;
    }
    .status-label.listening { color: #f87171; }
    .status-label.thinking  { color: #a855f7; }
    .status-label.speaking  { color: #34d399; }
    .status-label.error     { color: #ef4444; }

    .transcript-box { margin-top: 0.6rem; animation: fade-in 0.3s ease; }
    .bubble-speech {
      font-size: 0.85rem; line-height: 1.5; color: #94a3b8;
      font-style: italic; display: inline-block; padding: 0 1rem;
    }
    .reply-preview {
      margin-top: 0.75rem; padding: 0.7rem 0.9rem; border-radius: 0.75rem;
      background: rgba(15,23,42,0.72); border: 1px solid rgba(99,102,241,0.2);
      text-align: left; max-height: 130px; overflow-y: auto; animation: fade-in 0.3s ease;
    }
    .reply-preview p { margin: 0.3rem 0 0; font-size: 0.8rem; line-height: 1.5; color: #cbd5e1; }
    .reply-badge {
      font-size: 0.62rem; font-weight: 700; padding: 0.12rem 0.5rem; border-radius: 99px;
      text-transform: uppercase; letter-spacing: 0.06em;
    }
    .badge-local { background: rgba(16,185,129,0.15); color: #34d399; }
    .badge-gemini { background: rgba(99,102,241,0.15); color: #818cf8; }
    .badge-fallback { background: rgba(245,158,11,0.15); color: #fbbf24; }
    @keyframes fade-in { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
    .error-box { margin-top: 0.6rem; font-size: 0.78rem; color: #f87171; }

    /* Controls */
    .dashboard-controls {
      display: flex; gap: 0.75rem; width: 100%; justify-content: center; flex-wrap: wrap;
      margin-top: 1rem;
    }
    .ctrl-btn {
      display: flex; align-items: center; gap: 0.5rem;
      padding: 0.55rem 1.1rem; border-radius: 0.75rem; border: none;
      background: rgba(30,27,75,0.5); border: 1px solid rgba(99,102,241,0.15);
      color: #94a3b8; font-size: 0.8rem; font-weight: 700; cursor: pointer;
      transition: all 0.2s;
    }
    .ctrl-btn:hover:not(:disabled) {
      background: rgba(99,102,241,0.12); color: white; border-color: rgba(99,102,241,0.3);
    }
    .ctrl-btn:disabled { opacity: 0.3; cursor: not-allowed; }
    .handsfree-btn.active {
      color: #34d399; border-color: rgba(16,185,129,0.35); background: rgba(16,185,129,0.1);
    }
    .mute-btn.muted {
      color: #fbbf24; border-color: rgba(245,158,11,0.3);
      background: rgba(245,158,11,0.06);
    }
    .ctrl-btn .icon { font-size: 0.95rem; }

    /* Light Theme */
    :host-context([data-theme="light"]) .info-header h2 { color: #0f172a; }
    :host-context([data-theme="light"]) .info-header p  { color: #475569; }
    :host-context([data-theme="light"]) .voice-btn {
      background: linear-gradient(135deg, #e0e7ff 0%, #ffffff 100%);
      box-shadow: 0 10px 25px rgba(79,70,229,0.18), 0 0 0 1px rgba(99,102,241,0.25);
    }
    :host-context([data-theme="light"]) .voice-btn-inner { background: #ffffff; }
    :host-context([data-theme="light"]) .voice-btn-inner svg { color: #4f46e5; }
    :host-context([data-theme="light"]) .bubble-speech { color: #334155; }
    :host-context([data-theme="light"]) .reply-preview {
      background: #ffffff; border-color: rgba(99,102,241,0.2);
      box-shadow: 0 4px 14px rgba(15,23,42,0.06);
    }
    :host-context([data-theme="light"]) .reply-preview p { color: #1e293b; }
    :host-context([data-theme="light"]) .ctrl-btn {
      background: #ffffff; color: #334155; border-color: rgba(99,102,241,0.25);
    }
    :host-context([data-theme="light"]) .ctrl-btn:hover:not(:disabled) {
      background: #eef2ff; color: #4f46e5;
    }

    /* Mobile responsiveness */
    @media (max-width: 768px) {
      .voice-dashboard-container {
        padding: 1rem 0.85rem;
        overflow-y: auto;
        justify-content: flex-start;
        gap: 1rem;
      }
      .info-header { margin-bottom: 0.25rem; }
      .info-header h2 { font-size: 1.05rem; }
      .info-header p { font-size: 0.78rem; }
      .interactive-area { flex: none; padding: 1rem 0 0.25rem; }
      .voice-btn { width: 84px; height: 84px; margin-bottom: 1.25rem; }
      .glow-ring { width: 120px; height: 120px; }
      .glow-ring.listening { width: 150px; height: 150px; }
      .glow-ring.speaking { width: 145px; height: 145px; }
      .visualizer-bars { top: 4%; }
      .status-box { min-height: 70px; width: 100%; }
      .reply-preview { max-height: 170px; }
      .dashboard-controls { gap: 0.5rem; margin-top: 0.25rem; padding-bottom: 0.5rem; }
      .ctrl-btn { padding: 0.55rem 0.85rem; font-size: 0.76rem; min-height: 42px; }
    }
  `]
})
export class VoiceDashboardComponent implements OnInit, OnDestroy {
  state: VoiceState = 'idle';
  transcript = '';
  lastReply = '';
  lastSource = '';
  errorMessage = '';
  muted = false;
  handsFree = false;
  micSupported = false;
  bars = Array(15).fill(0);
  chatHistory: HistoryItem[] = [];
  private sessionId: number | null = null;
  private speakingInterval: ReturnType<typeof setInterval> | null = null;
  private handsFreeTimer: ReturnType<typeof setTimeout> | null = null;

  get statusText(): string {
    const map: Record<VoiceState, string> = {
      idle: 'Tap mic to speak',
      listening: 'Listening to you...',
      thinking: 'Analyzing query...',
      speaking: 'Assistant speaking',
      error: 'Speech error'
    };
    return map[this.state];
  }

  constructor(
    private speech: SpeechService,
    private chat: ChatService,
    private auth: AuthService,
    private sessionState: SessionStateService
  ) {
    this.micSupported = this.speech.isSupported;
  }

  ngOnInit() {
    const saved = this.sessionState.get<{
      transcript: string;
      lastReply: string;
      lastSource: string;
      muted: boolean;
      handsFree: boolean;
      chatHistory: HistoryItem[];
      sessionId: number | null;
    }>('voice');
    if (saved) {
      this.transcript = saved.transcript || '';
      this.lastReply = saved.lastReply || '';
      this.lastSource = saved.lastSource || '';
      this.muted = !!saved.muted;
      this.handsFree = !!saved.handsFree;
      this.chatHistory = saved.chatHistory || [];
      this.sessionId = saved.sessionId ?? null;
    }
  }

  ngOnDestroy() {
    this.clearTimers();
    this.speech.cancelSpeech();
    this.speech.stopListening();
  }

  toggleHandsFree() {
    this.handsFree = !this.handsFree;
    if (!this.handsFree && this.handsFreeTimer) {
      clearTimeout(this.handsFreeTimer);
      this.handsFreeTimer = null;
    }
    this.saveState();
  }

  onMicClick() {
    if (this.state === 'listening') {
      this.speech.stopListening();
      this.state = 'idle';
      return;
    }

    this.clearTimers();
    this.speech.cancelSpeech();
    this.errorMessage = '';
    this.transcript = '';

    if (this.speech.isRecorderSupported) {
      this.state = 'listening';
      this.speech.startRecording(
        (audioBlob) => {
          this.sendVoiceBlob(audioBlob);
        },
        () => { this.state = 'listening'; },
        () => {
          if (this.state === 'listening') {
            this.state = 'thinking';
          }
        },
        (err) => {
          this.state = 'error';
          this.errorMessage = err;
        }
      );
      return;
    }

    this.state = 'listening';
    this.speech.startListening(
      (heardText) => {
        this.transcript = heardText;
        this.fetchAnswer(heardText);
      },
      () => { this.state = 'listening'; },
      () => {
        if (this.state === 'listening') {
          this.state = 'idle';
        }
      },
      (err) => {
        this.state = 'error';
        this.errorMessage = err;
      }
    );
  }

  private sendVoiceBlob(audioBlob: Blob) {
    this.state = 'thinking';
    const priorHistory = [...this.chatHistory];

    this.chat.sendVoiceAudio(audioBlob, priorHistory).subscribe({
      next: (res) => {
        this.transcript = res.transcript;
        this.handleAssistantReply(res.transcript, res.answer, res.source, res.matched_faq_id, res.language);
      },
      error: (err) => {
        this.state = 'error';
        this.errorMessage = err?.error?.detail || 'Could not process voice input. Please try again.';
      }
    });
  }

  fetchAnswer(query: string) {
    this.state = 'thinking';
    const priorHistory = [...this.chatHistory];

    this.chat.sendMessage(query, priorHistory, 'auto').subscribe({
      next: (res) => {
        this.handleAssistantReply(query, res.answer, res.source, res.matched_faq_id, res.language);
      },
      error: () => {
        this.state = 'error';
        this.errorMessage = 'Could not fetch response. Verify API server is running.';
      }
    });
  }

  private handleAssistantReply(
    query: string,
    answer: string,
    source: string,
    matchedFaqId?: number,
    language?: string
  ) {
    this.chatHistory.push({ role: 'user', content: query });
    this.chatHistory.push({ role: 'model', content: answer });
    this.lastReply = answer;
    this.lastSource = source;
    this.saveState();

    const user = this.auth.currentUser;
    const isGuest = user ? user.isGuest : true;
    const userId = user?.isGuest ? null : (user?.userId ?? null);
    this.chat.saveHistory(
      isGuest,
      [
        { sender: 'user', text: query },
        {
          sender: 'assistant',
          text: answer,
          source: source as any,
          matchedFaqId
        }
      ],
      userId,
      this.sessionId
    ).subscribe({
      next: (saved) => {
        this.sessionId = saved.session_id;
        this.saveState();
      },
      error: () => {}
    });

    if (this.muted) {
      this.state = 'idle';
      return;
    }

    this.state = 'speaking';
    this.speech.speak(answer, this.muted, 0.95, language);
    this.speakingInterval = this.speech.onSpeakingChange((speaking) => {
      if (!speaking && this.state === 'speaking') {
        this.state = 'idle';
        if (this.handsFree && this.micSupported) {
          this.handsFreeTimer = setTimeout(() => {
            if (this.handsFree && this.state === 'idle') {
              this.onMicClick();
            }
          }, 450);
        }
      }
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this.clearTimers();
      this.speech.cancelSpeech();
      if (this.state === 'speaking') {
        this.state = 'idle';
      }
    }
    this.saveState();
  }

  resetAll() {
    this.clearTimers();
    this.handsFree = false;
    this.speech.cancelSpeech();
    this.speech.stopListening();
    this.state = 'idle';
    this.transcript = '';
    this.lastReply = '';
    this.lastSource = '';
    this.errorMessage = '';
    this.chatHistory = [];
    this.sessionId = null;
    this.sessionState.remove('voice');
  }

  private saveState() {
    this.sessionState.set('voice', {
      transcript: this.transcript,
      lastReply: this.lastReply,
      lastSource: this.lastSource,
      muted: this.muted,
      handsFree: this.handsFree,
      chatHistory: this.chatHistory,
      sessionId: this.sessionId
    });
  }

  private clearTimers() {
    if (this.speakingInterval) {
      clearInterval(this.speakingInterval);
      this.speakingInterval = null;
    }
    if (this.handsFreeTimer) {
      clearTimeout(this.handsFreeTimer);
      this.handsFreeTimer = null;
    }
  }
}
