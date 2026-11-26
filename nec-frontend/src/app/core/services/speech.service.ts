import { Injectable, NgZone } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

export type AssistantLanguage = 'en' | 'te' | 'hi' | 'ja';

@Injectable({ providedIn: 'root' })
export class SpeechService {
  private recognition: any = null;
  private recognitionSupported = false;
  private _voices: SpeechSynthesisVoice[] = [];

  // MediaRecorder state for language-agnostic audio capture
  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private silenceRaf: number | null = null;
  private maxRecordTimer: ReturnType<typeof setTimeout> | null = null;
  private recordedChunks: Blob[] = [];
  private manualAbort = false;

  // Backend TTS HTMLAudio playback state
  private currentAudio: HTMLAudioElement | null = null;
  private currentAudioUrl: string | null = null;
  private backendSpeaking = false;
  private speakToken = 0;

  constructor(private ngZone: NgZone, private http: HttpClient) {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      this.recognitionSupported = true;
      const rec = new SpeechRecognition();
      rec.continuous      = false;
      rec.interimResults  = false;
      rec.lang            = 'en-IN';
      rec.maxAlternatives = 1;
      this.recognition    = rec;
    }

    if ('speechSynthesis' in window) {
      const loadVoices = () => {
        this._voices = window.speechSynthesis.getVoices();
      };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }

  get isSupported(): boolean {
    return this.isRecorderSupported || this.recognitionSupported;
  }

  get isRecorderSupported(): boolean {
    return typeof navigator !== 'undefined'
      && !!navigator.mediaDevices
      && typeof navigator.mediaDevices.getUserMedia === 'function'
      && typeof MediaRecorder !== 'undefined';
  }

  /**
   * Record microphone audio with automatic silence detection so users can speak
   * in English, Telugu, or Hindi without picking a language beforehand.
   */
  async startRecording(
    onAudioReady: (blob: Blob) => void,
    onStart: () => void,
    onEnd: () => void,
    onError: (msg: string) => void
  ): Promise<void> {
    if (!this.isRecorderSupported) {
      onError('Microphone recording is not supported in this browser.');
      return;
    }

    this.stopRecording(true);
    this.manualAbort = false;
    this.recordedChunks = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.mediaStream = stream;

      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
      const mimeType = preferredTypes.find(t => MediaRecorder.isTypeSupported(t)) || '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      this.mediaRecorder = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.recordedChunks.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const chunks = [...this.recordedChunks];
        const actualType = recorder.mimeType || 'audio/webm';
        this.cleanupRecordingResources();

        this.ngZone.run(() => {
          onEnd();
          if (this.manualAbort) return;
          if (!chunks.length) {
            onError('No speech detected. Tap the mic and speak clearly.');
            return;
          }
          const blob = new Blob(chunks, { type: actualType });
          if (blob.size < 800) {
            onError('Recording too short. Tap the mic and speak clearly.');
            return;
          }
          onAudioReady(blob);
        });
      };

      recorder.onerror = () => {
        this.cleanupRecordingResources();
        this.ngZone.run(() => {
          onEnd();
          onError('Microphone error while recording.');
        });
      };

      recorder.start(250);
      this.ngZone.run(() => onStart());

      // Monitor mic volume to auto-stop after ~1.4s of silence once speech starts
      this.startSilenceMonitor(stream);

      // Safety cap at 18 seconds
      this.maxRecordTimer = setTimeout(() => {
        if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
          this.mediaRecorder.stop();
        }
      }, 18000);
    } catch (err: any) {
      this.cleanupRecordingResources();
      this.ngZone.run(() => {
        onEnd();
        const name = err?.name || '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          onError('Microphone blocked. Allow mic access in your browser and reload.');
        } else if (name === 'NotFoundError') {
          onError('No microphone device found.');
        } else {
          onError('Could not access microphone.');
        }
      });
    }
  }

  /** Stop recording. Pass abort=true to discard instead of submitting. */
  stopRecording(abort = false): void {
    this.manualAbort = abort;
    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      try {
        this.mediaRecorder.stop();
        return;
      } catch {}
    }
    this.cleanupRecordingResources();
  }

  /** Fallback Web Speech API recognizer (used only if MediaRecorder unavailable). */
  startListening(
    onResult: (transcript: string) => void,
    onStart: () => void,
    onEnd: () => void,
    onError: (msg: string) => void
  ): void {
    if (!this.recognition) { onError('Speech recognition not supported.'); return; }

    this.recognition.onstart = () => this.ngZone.run(() => onStart());
    this.recognition.onend = () => this.ngZone.run(() => onEnd());
    this.recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        this.ngZone.run(() => onResult(transcript));
      } else {
        this.ngZone.run(() => onError('Could not understand. Please try again.'));
      }
    };
    this.recognition.onerror = (event: any) => {
      this.ngZone.run(() => {
        onEnd();
        if (event.error !== 'aborted') {
          onError(`Mic error: ${event.error}`);
        }
      });
    };

    try { this.recognition.abort(); } catch {}
    setTimeout(() => {
      try { this.recognition.start(); } catch {
        this.ngZone.run(() => onError('Could not start mic. Try again.'));
      }
    }, 100);
  }

  stopListening(): void {
    this.stopRecording(true);
    try { this.recognition?.abort(); } catch {}
  }

  /**
   * Speak text in the detected language ('en' | 'te' | 'hi' | 'ja').
   * Uses backend neural TTS (/api/tts: edge-tts + gTTS) for uniform high-quality
   * voices across all 4 languages, with browser speechSynthesis as offline fallback.
   */
  speak(text: string, muted: boolean, rate = 0.95, lang?: AssistantLanguage | string): void {
    if (muted) return;
    this.cancelSpeech();

    const detectedLang = this.resolveLanguage(text, lang);
    this.speakViaBackend(text, detectedLang, rate);
  }

  cancelSpeech(): void {
    this.speakToken++;
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch {}
      this.currentAudio = null;
    }
    if (this.currentAudioUrl) {
      URL.revokeObjectURL(this.currentAudioUrl);
      this.currentAudioUrl = null;
    }
    this.backendSpeaking = false;
  }

  isSpeakingNow(): boolean {
    const synthSpeaking = 'speechSynthesis' in window && window.speechSynthesis.speaking;
    return this.backendSpeaking || synthSpeaking;
  }

  onSpeakingChange(cb: (speaking: boolean) => void): ReturnType<typeof setInterval> {
    const startedAt = Date.now();
    let sawSpeaking = false;
    const interval = setInterval(() => {
      const speaking = this.isSpeakingNow();
      if (speaking) sawSpeaking = true;
      cb(speaking);
      // Wait briefly (up to 1.5s) for async audio/TTS startup before stopping poll
      if (!speaking && (sawSpeaking || Date.now() - startedAt > 1500)) {
        clearInterval(interval);
      }
    }, 250);
    return interval;
  }

  private speakViaBackend(text: string, language: AssistantLanguage, rate: number): void {
    const token = ++this.speakToken;
    this.backendSpeaking = true;
    this.http.post(`${environment.fastApiUrl}/api/tts`, { text, language }, { responseType: 'blob' }).subscribe({
      next: (blob) => {
        if (token !== this.speakToken || !this.backendSpeaking) return; // cancelled or superseded
        const url = URL.createObjectURL(blob);
        this.currentAudioUrl = url;
        const audio = new Audio(url);
        audio.playbackRate = Math.min(Math.max(rate, 0.8), 1.25);
        this.currentAudio = audio;

        const finish = () => {
          this.ngZone.run(() => {
            this.backendSpeaking = false;
            if (this.currentAudioUrl === url) {
              URL.revokeObjectURL(url);
              this.currentAudioUrl = null;
            }
            if (this.currentAudio === audio) {
              this.currentAudio = null;
            }
          });
        };

        audio.onended = finish;
        audio.onerror = finish;
        audio.play().catch(finish);
      },
      error: () => {
        this.backendSpeaking = false;
        // Final fallback to browser speechSynthesis if available
        if ('speechSynthesis' in window) {
          const utterance = new SpeechSynthesisUtterance(text.replace(/[*_`#]+/g, ''));
          utterance.lang = language === 'te' ? 'te-IN' : (language === 'hi' ? 'hi-IN' : (language === 'ja' ? 'ja-JP' : 'en-IN'));
          utterance.rate = rate;
          window.speechSynthesis.speak(utterance);
        }
      }
    });
  }

  private resolveLanguage(text: string, hint?: string): AssistantLanguage {
    if (/[\u0C00-\u0C7F]/.test(text)) return 'te';
    if (/[\u0900-\u097F]/.test(text)) return 'hi';
    if (/[\u3040-\u30FF\u4E00-\u9FAF]/.test(text)) return 'ja';
    if (hint === 'te' || hint === 'hi' || hint === 'ja' || hint === 'en') return hint;
    return 'en';
  }

  private startSilenceMonitor(stream: MediaStream): void {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.audioCtx = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);

      const data = new Uint8Array(analyser.fftSize);
      let heardSpeech = false;
      let silenceStart = 0;
      const startTime = performance.now();

      const check = () => {
        if (!this.mediaRecorder || this.mediaRecorder.state !== 'recording') return;
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        const now = performance.now();

        if (rms > 0.02) {
          heardSpeech = true;
          silenceStart = 0;
        } else if (heardSpeech) {
          if (!silenceStart) silenceStart = now;
          if (now - silenceStart > 1400) {
            this.mediaRecorder.stop();
            return;
          }
        } else if (now - startTime > 7000) {
          // Nobody spoke within 7s
          this.mediaRecorder.stop();
          return;
        }

        this.silenceRaf = requestAnimationFrame(check);
      };

      this.silenceRaf = requestAnimationFrame(check);
    } catch {}
  }

  private cleanupRecordingResources(): void {
    if (this.silenceRaf !== null) {
      cancelAnimationFrame(this.silenceRaf);
      this.silenceRaf = null;
    }
    if (this.maxRecordTimer) {
      clearTimeout(this.maxRecordTimer);
      this.maxRecordTimer = null;
    }
    if (this.audioCtx) {
      try { this.audioCtx.close(); } catch {}
      this.audioCtx = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(t => t.stop());
      this.mediaStream = null;
    }
    this.mediaRecorder = null;
  }

  private _pickVoice(lang: AssistantLanguage = 'en'): SpeechSynthesisVoice | null {
    const voices = this._voices.length ? this._voices : window.speechSynthesis.getVoices();

    if (lang === 'te') {
      return voices.find(v => v.lang.toLowerCase().startsWith('te')) || null;
    }
    if (lang === 'hi') {
      return voices.find(v => v.lang.toLowerCase().startsWith('hi')) || null;
    }
    if (lang === 'ja') {
      return voices.find(v => v.lang.toLowerCase().startsWith('ja')) || null;
    }

    const femalePreference = [
      'microsoft zira',
      'microsoft hazel',
      'google uk english female',
      'google us english',
      'samantha',
      'karen',
      'moira',
      'tessa',
      'veena',
      'fiona',
    ];

    for (const pref of femalePreference) {
      const match = voices.find(v => v.name.toLowerCase().includes(pref));
      if (match) return match;
    }

    return voices.find(v => v.lang.startsWith('en')) || voices[0] || null;
  }

  private _cleanForTTS(text: string): string {
    return text
      .replace(/[*_`#]+/g, '')
      .replace(/admissions\.nrtec\.in/gi, 'admissions dot n r t e c dot in')
      .replace(/admissions@nrtec\.in/gi,  'admissions at n r t e c dot in')
      .replace(/nrtec\.in/gi,             'n r t e c dot in')
      .replace(/CSE-AI\b/gi,              'C S E Artificial Intelligence')
      .replace(/CSE-Cyber/gi,             'C S E Cyber Security')
      .replace(/CSE-DS/gi,                'C S E Data Science')
      .replace(/M\.Tech/gi,               'M Tech')
      .replace(/B\.Tech/gi,               'B Tech')
      .replace(/10\+2/g,                  'ten plus two')
      .replace(/(\d{3})(\d{3})(\d{4})/g, '$1, $2, $3')
      .replace(/AICTE/g,                  'A I C T E')
      .replace(/NAAC/g,                   'N A A C')
      .replace(/JNTUK/g,                  'J N T U K')
      .replace(/APSCHE/g,                 'A P S C H E')
      .replace(/EAPCET/g,                 'E A P C E T')
      .replace(/APICET/g,                 'A P I C E T')
      .replace(/PGECET/g,                 'P G E C E T');
  }
}
