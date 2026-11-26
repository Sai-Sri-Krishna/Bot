import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ThemeService } from '../../core/services/theme.service';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="auth-screen">
      <!-- Full-page NEC gate background -->
      <div class="auth-hero-bg">
        <img src="/nec_gate_bg.jpg?v=2" alt="Narasaraopeta Engineering College Gate" class="hero-img" onerror="this.style.display='none'"/>
        <div class="hero-overlay"></div>
      </div>

      <!-- Centered login container -->
      <div class="center-panel">
      <button class="auth-theme-btn" (click)="theme.toggle()" [title]="theme.isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'">
        {{ theme.isLight ? '🌙 Dark' : '☀️ Light' }}
      </button>
      <div class="auth-card" [class.shake]="shaking">
        <div class="card-header">
          <h1 class="card-title">Welcome Back</h1>
          <p class="card-sub">Sign in to manage the AI assistant</p>
        </div>

        <!-- Form -->
        <form class="auth-form" (ngSubmit)="onLogin()" #f="ngForm">
          <div class="form-group" [class.error]="emailErr">
            <label>Email Address</label>
            <div class="input-wrap">
              <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
                <polyline points="22,6 12,13 2,6"/>
              </svg>
              <input id="auth-email" type="email" [(ngModel)]="email" name="email"
                     placeholder="nrtec2k26@gmail.com"
                     (blur)="validateEmail()" autocomplete="email"/>
            </div>
            <span class="field-error" *ngIf="emailErr">{{ emailErr }}</span>
          </div>

          <div class="form-group" [class.error]="passErr">
            <label>Password</label>
            <div class="input-wrap">
              <svg class="input-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
              </svg>
              <input id="auth-password" [type]="showPass ? 'text' : 'password'"
                     [(ngModel)]="password" name="password"
                     placeholder="Enter your password"
                     autocomplete="current-password"/>
              <button type="button" class="eye-btn" (click)="showPass = !showPass" tabindex="-1">
                <svg *ngIf="!showPass" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                  <circle cx="12" cy="12" r="3"/>
                </svg>
                <svg *ngIf="showPass" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
                  <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
                  <line x1="1" y1="1" x2="23" y2="23"/>
                </svg>
              </button>
            </div>
            <span class="field-error" *ngIf="passErr">{{ passErr }}</span>
          </div>

          <div class="error-banner" *ngIf="loginError">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="err-icon">
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/>
              <line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            {{ loginError }}
          </div>

          <button id="auth-login-btn" class="btn-primary" type="submit" [disabled]="loading">
            <span *ngIf="!loading">Sign In</span>
            <span *ngIf="loading" class="spinner"></span>
          </button>
        </form>

        <div class="divider"><span>or</span></div>

        <button id="auth-guest-btn" class="btn-guest" (click)="onGuest()" [disabled]="loading">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
            <circle cx="12" cy="7" r="4"/>
          </svg>
          Continue as Guest
        </button>

        <p class="guest-note">Guest mode gives read-only access to the assistant.</p>
      </div>
      </div>
    </div>
  `,
  styles: [`
    .auth-screen {
      min-height: 100vh;
      display: flex; align-items: flex-end; justify-content: center;
      overflow-x: hidden; overflow-y: auto; position: relative;
    }
    /* Full-page gate background */
    .auth-hero-bg { position: fixed; inset: 0; z-index: 0; overflow: hidden; }
    .auth-hero-bg .hero-img {
      width: 100%; height: 112%; object-fit: cover; object-position: center top;
      transform: translateY(-10%);
      opacity: 0.95;
    }
    .auth-hero-bg .hero-overlay {
      position: absolute; inset: 0;
      background: linear-gradient(180deg,
        rgba(13,17,23,0.04) 0%,
        rgba(13,17,23,0.22) 48%,
        rgba(13,17,23,0.58) 100%);
    }
    /* Centered panel positioned well below the gate arch title */
    .center-panel {
      position: relative; z-index: 10;
      width: 100%; min-height: 100vh;
      display: flex; align-items: flex-end; justify-content: center;
      padding: clamp(240px, 38vh, 360px) 1.5rem 1.5rem;
    }
    .auth-card {
      width: 100%; max-width: 400px;
      background: rgba(15, 23, 42, 0.32);
      border: 1px solid rgba(255, 255, 255, 0.22);
      border-radius: 1.5rem;
      padding: 1.6rem 2rem;
      backdrop-filter: blur(3px);
      -webkit-backdrop-filter: blur(3px);
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
    }
    .auth-card.shake { animation: shake 0.5s ease; }
    @keyframes shake {
      0%,100% { transform: translateX(0); }
      25%      { transform: translateX(-8px); }
      75%      { transform: translateX(8px); }
    }
    .card-header { text-align: center; margin-bottom: 1.15rem; }
    .card-title  { font-size: 1.4rem; font-weight: 800; color: white; margin: 0 0 0.2rem; text-shadow: 0 2px 10px rgba(0,0,0,0.5); }
    .card-sub    { font-size: 0.84rem; color: #e2e8f0; margin: 0; text-shadow: 0 1px 6px rgba(0,0,0,0.5); }
    .auth-form   { display: flex; flex-direction: column; gap: 0.9rem; }
    .form-group  { display: flex; flex-direction: column; gap: 0.35rem; }
    .form-group label { font-size: 0.8rem; font-weight: 600; color: #f1f5f9; letter-spacing: 0.04em; text-shadow: 0 1px 4px rgba(0,0,0,0.6); }
    .input-wrap  { position: relative; }
    .input-icon  { position: absolute; left: 0.9rem; top: 50%; transform: translateY(-50%); width: 1rem; height: 1rem; color: #cbd5e1; }
    .input-wrap input {
      width: 100%; padding: 0.7rem 0.9rem 0.7rem 2.5rem;
      background: rgba(15, 23, 42, 0.45);
      border: 1px solid rgba(255, 255, 255, 0.22);
      border-radius: 0.75rem; color: white; font-size: 0.9rem;
      transition: border-color 0.2s, box-shadow 0.2s;
      box-sizing: border-box;
    }
    .input-wrap input:focus { outline: none; border-color: #818cf8; box-shadow: 0 0 0 3px rgba(99,102,241,0.2); }
    .input-wrap input::placeholder { color: #cbd5e1; opacity: 0.7; }
    .eye-btn { position: absolute; right: 0.75rem; top: 50%; transform: translateY(-50%); background: none; border: none; cursor: pointer; color: #4b5563; padding: 0; }
    .eye-btn svg { width: 1rem; height: 1rem; }
    .form-group.error .input-wrap input { border-color: #ef4444; }
    .field-error  { font-size: 0.75rem; color: #ef4444; }
    .error-banner {
      display: flex; align-items: center; gap: 0.5rem;
      background: rgba(239,68,68,0.12); border: 1px solid rgba(239,68,68,0.3);
      border-radius: 0.5rem; padding: 0.6rem 0.9rem;
      color: #f87171; font-size: 0.82rem;
    }
    .err-icon { width: 1rem; height: 1rem; flex-shrink: 0; }
    .btn-primary {
      width: 100%; padding: 0.85rem;
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      border: none; border-radius: 0.75rem;
      color: white; font-size: 0.95rem; font-weight: 700; cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      transition: opacity 0.2s, transform 0.15s;
      margin-top: 0.25rem;
    }
    .btn-primary:hover:not(:disabled) { opacity: 0.9; transform: translateY(-1px); }
    .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
    .spinner {
      width: 1.2rem; height: 1.2rem;
      border: 2px solid rgba(255,255,255,0.3);
      border-top-color: white; border-radius: 50%;
      animation: spin 0.6s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .divider { display: flex; align-items: center; gap: 0.75rem; margin: 1.25rem 0; }
    .divider::before,.divider::after { content:''; flex:1; height:1px; background: rgba(99,102,241,0.15); }
    .divider span { color: #4b5563; font-size: 0.75rem; }
    .btn-guest {
      width: 100%; padding: 0.8rem;
      background: rgba(15, 23, 42, 0.35);
      border: 1px solid rgba(255, 255, 255, 0.28);
      border-radius: 0.75rem;
      color: #f1f5f9; font-size: 0.9rem; font-weight: 600;
      cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 0.5rem;
      transition: background 0.2s, border-color 0.2s;
    }
    .btn-guest svg { width: 1rem; height: 1rem; }
    .btn-guest:hover:not(:disabled) { background: rgba(99,102,241,0.22); border-color: #818cf8; }
    .btn-guest:disabled { opacity: 0.5; cursor: not-allowed; }
    .guest-note { text-align: center; font-size: 0.72rem; color: #cbd5e1; margin: 0.75rem 0 0; }

    /* Responsiveness for smaller screens */
    @media (max-width: 768px) {
      .center-panel { min-height: 100dvh; padding: clamp(130px, 24vh, 220px) 1rem 1.5rem; }
      .auth-card { padding: 1.35rem 1.15rem; border-radius: 1.25rem; }
      .input-wrap input { font-size: 16px; }
      .auth-theme-btn { top: 0.85rem; right: 0.85rem; }
    }

    .auth-theme-btn {
      position: absolute; top: 1.25rem; right: 1.25rem; z-index: 20;
      padding: 0.38rem 0.8rem; border-radius: 99px;
      background: rgba(15,23,42,0.55); border: 1px solid rgba(255,255,255,0.25);
      color: #f1f5f9; font-size: 0.75rem; font-weight: 700; cursor: pointer;
      backdrop-filter: blur(8px);
    }
    :host-context([data-theme="light"]) .auth-hero-bg .hero-overlay {
      background: linear-gradient(180deg,
        rgba(248,250,252,0.02) 0%,
        rgba(248,250,252,0.18) 50%,
        rgba(15,23,42,0.32) 100%);
    }
    :host-context([data-theme="light"]) .auth-card {
      background: rgba(255, 255, 255, 0.32);
      border-color: rgba(255, 255, 255, 0.55);
      backdrop-filter: blur(3px);
      -webkit-backdrop-filter: blur(3px);
      box-shadow: 0 20px 50px rgba(15,23,42,0.18);
    }
    :host-context([data-theme="light"]) .card-title { color: #0f172a; text-shadow: none; }
    :host-context([data-theme="light"]) .card-sub { color: #1e293b; text-shadow: none; }
    :host-context([data-theme="light"]) .form-group label { color: #0f172a; text-shadow: none; }
    :host-context([data-theme="light"]) .input-wrap input {
      background: rgba(255, 255, 255, 0.62); color: #0f172a; border-color: rgba(15,23,42,0.2);
    }
    :host-context([data-theme="light"]) .input-wrap input::placeholder { color: #475569; }
    :host-context([data-theme="light"]) .input-icon { color: #475569; }
    :host-context([data-theme="light"]) .btn-guest {
      background: rgba(255,255,255,0.5); color: #1e1b4b; border-color: rgba(79,70,229,0.45);
    }
    :host-context([data-theme="light"]) .guest-note { color: #1e293b; }
    :host-context([data-theme="light"]) .auth-theme-btn {
      background: #ffffff; color: #4f46e5; border-color: rgba(79,70,229,0.25);
    }
  `]
})
export class AuthComponent {
  email = '';
  password = '';
  showPass = false;
  loading = false;
  shaking = false;
  loginError = '';
  emailErr = '';
  passErr = '';

  constructor(private auth: AuthService, private router: Router, public theme: ThemeService) { }

  validateEmail() {
    this.emailErr = this.email && !this.email.includes('@') ? 'Please enter a valid email.' : '';
  }

  onLogin() {
    this.loginError = '';
    if (!this.email || !this.password) {
      this.emailErr = !this.email ? 'Email is required.' : '';
      this.passErr = !this.password ? 'Password is required.' : '';
      this.triggerShake();
      return;
    }
    this.loading = true;
    this.auth.login(this.email, this.password).subscribe({
      next: () => { this.loading = false; this.router.navigate(['/app/chat']); },
      error: () => {
        this.loading = false;
        this.loginError = 'Invalid email or password. Please try again.';
        this.triggerShake();
      }
    });
  }

  onGuest() {
    this.loading = true;
    this.auth.guestLogin().subscribe({
      next: () => { this.loading = false; this.router.navigate(['/app/chat']); },
      error: () => { this.loading = false; this.loginError = 'Failed to start guest session.'; }
    });
  }

  private triggerShake() {
    this.shaking = true;
    setTimeout(() => this.shaking = false, 500);
  }
}
