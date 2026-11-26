import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ThemeService } from '../../core/services/theme.service';
import { SessionStateService } from '../../core/services/session-state.service';
import { environment } from '../../../environments/environment';
import { NecLogoComponent } from '../../shared/components/nec-logo/nec-logo.component';
import { ChatComponent } from '../chat/chat.component';
import { FaqsComponent } from '../faqs/faqs.component';
import { VoiceDashboardComponent } from '../voice-dashboard/voice-dashboard.component';
import { ContactInfoComponent } from '../contact-info/contact-info.component';
import { AdmissionsToolsComponent } from '../admissions-tools/admissions-tools.component';

type Tab = 'dashboard' | 'chat' | 'tools' | 'contact' | 'faqs';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [
    CommonModule, 
    NecLogoComponent, 
    ChatComponent, 
    FaqsComponent,
    VoiceDashboardComponent,
    ContactInfoComponent,
    AdmissionsToolsComponent
  ],
  template: `
    <div class="app-shell">
      <!-- Sidebar -->
      <aside class="sidebar" [class.collapsed]="sidebarCollapsed">
        <div class="sidebar-top">
          <div class="logo-area">
            <app-nec-logo [size]="sidebarCollapsed ? 'sm' : 'md'"></app-nec-logo>
          </div>
          <button class="collapse-btn" (click)="toggleSidebar()" title="Toggle sidebar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/>
              <line x1="3" y1="18" x2="21" y2="18"/>
            </svg>
          </button>
        </div>

        <nav class="nav-items">
          <button id="nav-dashboard" class="nav-btn" [class.active]="activeTab === 'dashboard'" (click)="setTab('dashboard')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/>
              <rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/>
            </svg>
            <span *ngIf="!sidebarCollapsed">Voice Dashboard</span>
          </button>
          <button id="nav-chat" class="nav-btn" [class.active]="activeTab === 'chat'" (click)="setTab('chat')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
            <span *ngIf="!sidebarCollapsed">Chat Transcript</span>
          </button>
          <button id="nav-tools" class="nav-btn" [class.active]="activeTab === 'tools'" (click)="setTab('tools')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 20V10"/><path d="M18 20V4"/><path d="M6 20v-4"/>
            </svg>
            <span *ngIf="!sidebarCollapsed">Admissions Tools</span>
          </button>
          <button id="nav-contact" class="nav-btn" [class.active]="activeTab === 'contact'" (click)="setTab('contact')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/>
              <polyline points="22,6 12,13 2,6"/>
            </svg>
            <span *ngIf="!sidebarCollapsed">Contact Info</span>
          </button>
          <button id="nav-faqs" class="nav-btn" [class.active]="activeTab === 'faqs'" (click)="setTab('faqs')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"/>
              <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
            <span *ngIf="!sidebarCollapsed">Suggested FAQs</span>
          </button>
          <button id="nav-admin" class="nav-btn" *ngIf="isAdmin" (click)="goAdmin()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/>
            </svg>
            <span *ngIf="!sidebarCollapsed">Admin</span>
          </button>
        </nav>

        <div class="sidebar-bottom">
          <div class="user-pill" *ngIf="!sidebarCollapsed">
            <div class="user-avatar-sm">{{ userInitial }}</div>
            <div class="user-info">
              <span class="user-name">{{ userName }}</span>
              <span class="user-role">{{ isGuest ? 'Guest' : 'Admin' }}</span>
            </div>
          </div>
          <button id="nav-logout" class="nav-btn logout-btn" (click)="logout()" title="Sign out">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
            <span *ngIf="!sidebarCollapsed">Sign Out</span>
          </button>
        </div>
      </aside>

      <!-- Main panel -->
      <main class="main-panel">
        <!-- Top bar -->
        <header class="top-bar">
          <div class="active-tab-title">
            <span class="tab-label">{{ activeTabLabel }}</span>
          </div>
          <div class="top-actions">
            <button id="theme-toggle-btn"
                    class="theme-btn"
                    (click)="toggleTheme()"
                    [title]="isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'">
              <svg *ngIf="!isLight" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="5"/>
                <line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
                <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
              </svg>
              <svg *ngIf="isLight" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
              </svg>
              <span>{{ isLight ? 'Dark' : 'Light' }}</span>
            </button>
            <div class="status-dot" [class]="serviceStatus" [title]="serviceStatusTitle"></div>
          </div>
        </header>

        <!-- Content -->
        <div class="content-area">
          <app-voice-dashboard *ngIf="activeTab === 'dashboard'"></app-voice-dashboard>
          <app-chat *ngIf="activeTab === 'chat'" #chatRef></app-chat>
          <app-admissions-tools *ngIf="activeTab === 'tools'" (askAi)="onFaqSelected($event)" (requestCallback)="onCallbackRequested($event)"></app-admissions-tools>
          <app-contact-info *ngIf="activeTab === 'contact'" [prefillNote]="callbackPrefill"></app-contact-info>
          <app-faqs *ngIf="activeTab === 'faqs'" (questionSelected)="onFaqSelected($event)"></app-faqs>
        </div>
      </main>
    </div>
  `,
  styles: [`
    .app-shell {
      display: flex; height: 100vh; height: 100dvh; overflow: hidden;
      background: radial-gradient(ellipse at 10% 80%, #1e1b4b 0%, #0f172a 50%, #0d1117 100%);
      position: relative;
    }
    .app-shell::before {
      content: '';
      position: absolute; inset: 0;
      background: url('/nec_hero_bg.png') center/cover no-repeat;
      opacity: 0.05;
      pointer-events: none;
      z-index: 0;
    }
    /* Sidebar */
    .sidebar {
      display: flex; flex-direction: column;
      background: rgba(15,23,42,0.9); border-right: 1px solid rgba(99,102,241,0.15);
      width: 220px; min-width: 220px; transition: width 0.3s, min-width 0.3s;
      backdrop-filter: blur(20px); position: relative; z-index: 1;
    }
    .sidebar.collapsed { width: 60px; min-width: 60px; }
    .sidebar-top {
      display: flex; align-items: center; justify-content: space-between;
      padding: 1.25rem 0.75rem; border-bottom: 1px solid rgba(99,102,241,0.1);
    }
    .sidebar.collapsed .logo-area { overflow: hidden; }
    .sidebar.collapsed .logo-text  { display: none; }
    .collapse-btn {
      background: none; border: none; color: #4b5563; cursor: pointer;
      width: 1.75rem; height: 1.75rem; display: flex; align-items: center; justify-content: center;
      border-radius: 0.375rem; transition: color 0.15s, background 0.15s; flex-shrink: 0;
    }
    .collapse-btn:hover { color: #818cf8; background: rgba(99,102,241,0.1); }
    .collapse-btn svg   { width: 1.1rem; height: 1.1rem; }
    .nav-items { flex: 1; display: flex; flex-direction: column; gap: 0.25rem; padding: 1rem 0.5rem; }
    .nav-btn {
      width: 100%; display: flex; align-items: center; gap: 0.75rem;
      padding: 0.65rem 0.75rem; border-radius: 0.625rem; border: none;
      background: none; color: #64748b; font-size: 0.88rem; font-weight: 500;
      cursor: pointer; transition: color 0.15s, background 0.15s; text-align: left;
    }
    .nav-btn svg { width: 1.1rem; height: 1.1rem; flex-shrink: 0; }
    .nav-btn.active, .nav-btn:hover { background: rgba(99,102,241,0.12); color: #a5b4fc; }
    .nav-btn.active { color: #818cf8; font-weight: 700; }
    .sidebar-bottom { padding: 0.75rem 0.5rem 1rem; border-top: 1px solid rgba(99,102,241,0.1); display: flex; flex-direction: column; gap: 0.5rem; }
    .user-pill { display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem 0.5rem; }
    .user-avatar-sm {
      width: 2rem; height: 2rem; border-radius: 50%;
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      display: flex; align-items: center; justify-content: center;
      font-size: 0.8rem; font-weight: 800; color: white; flex-shrink: 0;
    }
    .user-name  { font-size: 0.8rem; font-weight: 600; color: #e2e8f0; display: block; }
    .user-role  { font-size: 0.68rem; color: #4b5563; display: block; }
    .logout-btn { color: #ef4444 !important; }
    .logout-btn:hover { background: rgba(239,68,68,0.08) !important; }
    /* Main panel */
    .main-panel { flex: 1; display: flex; flex-direction: column; min-width: 0; position: relative; z-index: 1; }
    .top-bar {
      display: flex; align-items: center; justify-content: space-between;
      padding: 0.75rem 1.25rem;
      border-bottom: 1px solid rgba(99,102,241,0.1);
      background: rgba(15,23,42,0.6); backdrop-filter: blur(10px);
    }
    .top-actions { display: flex; align-items: center; gap: 0.75rem; }
    .theme-btn {
      display: inline-flex; align-items: center; gap: 0.35rem;
      padding: 0.28rem 0.65rem; border-radius: 99px;
      background: rgba(99,102,241,0.12); border: 1px solid rgba(99,102,241,0.25);
      color: #a5b4fc; font-size: 0.72rem; font-weight: 700; cursor: pointer;
      transition: all 0.2s;
    }
    .theme-btn:hover { background: rgba(99,102,241,0.24); color: white; }
    .theme-btn svg { width: 0.85rem; height: 0.85rem; }
    .status-dot {
      width: 8px; height: 8px; border-radius: 50%; background: #64748b;
      transition: background 0.3s, box-shadow 0.3s;
    }
    .status-dot.online  { background: #10b981; box-shadow: 0 0 6px #10b981; }
    .status-dot.partial { background: #f59e0b; box-shadow: 0 0 6px #f59e0b; }
    .status-dot.offline { background: #ef4444; box-shadow: 0 0 6px #ef4444; }
    .active-tab-title {
      font-size: 0.9rem; font-weight: 700; color: #a5b4fc;
      letter-spacing: 0.05em; text-transform: uppercase;
    }
    .content-area { flex: 1; overflow: hidden; display: flex; flex-direction: column; }
    .content-area > * { flex: 1; min-height: 0; }

    /* Responsiveness for mobile and tablets */
    @media (max-width: 768px) {
      .app-shell { flex-direction: column-reverse; }
      .sidebar {
        width: 100% !important;
        min-width: 0 !important;
        flex-direction: row;
        align-items: center;
        border-right: none;
        border-top: 1px solid rgba(99,102,241,0.18);
        padding-bottom: env(safe-area-inset-bottom);
      }
      .sidebar-top { display: none; }
      .nav-items {
        flex: 1;
        flex-direction: row;
        justify-content: space-around;
        align-items: center;
        padding: 0.3rem 0.2rem;
        gap: 0.15rem;
        overflow-x: auto;
      }
      .nav-btn span { display: none !important; }
      .nav-btn {
        justify-content: center;
        padding: 0.55rem 0.45rem;
        min-height: 42px;
        flex: 1;
      }
      .user-pill { display: none !important; }
      .sidebar-bottom {
        flex-direction: row;
        align-items: center;
        padding: 0.3rem 0.35rem 0.3rem 0.25rem;
        border-top: none;
        border-left: 1px solid rgba(99,102,241,0.14);
        flex-shrink: 0;
      }
      .top-bar { padding: 0.6rem 0.85rem; }
      .active-tab-title { font-size: 0.78rem; }
    }

    /* Light Theme */
    :host-context([data-theme="light"]) .app-shell {
      background: radial-gradient(ellipse at 10% 80%, #e0e7ff 0%, #f1f5f9 55%, #f8fafc 100%);
    }
    :host-context([data-theme="light"]) .sidebar {
      background: rgba(255,255,255,0.92);
      border-right-color: rgba(99,102,241,0.18);
    }
    :host-context([data-theme="light"]) .top-bar {
      background: rgba(255,255,255,0.85);
      border-bottom-color: rgba(99,102,241,0.16);
    }
    :host-context([data-theme="light"]) .active-tab-title { color: #4f46e5; }
    :host-context([data-theme="light"]) .nav-btn { color: #475569; }
    :host-context([data-theme="light"]) .nav-btn.active,
    :host-context([data-theme="light"]) .nav-btn:hover {
      background: rgba(99,102,241,0.12); color: #4f46e5;
    }
    :host-context([data-theme="light"]) .user-name { color: #0f172a; }
    :host-context([data-theme="light"]) .user-role { color: #64748b; }
    :host-context([data-theme="light"]) .theme-btn {
      background: rgba(79,70,229,0.08); color: #4f46e5; border-color: rgba(79,70,229,0.25);
    }
    :host-context([data-theme="light"]) .theme-btn:hover {
      background: #4f46e5; color: white;
    }
    :host-context([data-theme="light"]) ::ng-deep .logo-title { color: #0f172a !important; }
    :host-context([data-theme="light"]) ::ng-deep .logo-subtitle { color: #4f46e5 !important; }
  `]
})
export class MainLayoutComponent implements OnInit, OnDestroy {
  @ViewChild('chatRef') chatRef?: ChatComponent;

  activeTab: Tab = 'dashboard';
  sidebarCollapsed = false;
  isAdmin = false;
  isGuest = false;
  userName    = '';
  userInitial = '?';
  callbackPrefill = '';
  serviceStatus: 'online' | 'partial' | 'offline' = 'offline';
  serviceStatusTitle = 'Checking backend services...';
  private healthTimer: ReturnType<typeof setInterval> | null = null;

  get activeTabLabel(): string {
    const labels: Record<Tab, string> = {
      dashboard: 'Voice Dashboard',
      chat: 'Chat Transcript',
      tools: 'Admissions Tools',
      contact: 'Contact Info',
      faqs: 'Suggested FAQs'
    };
    return labels[this.activeTab];
  }

  get isLight(): boolean {
    return this.theme.isLight;
  }

  constructor(
    private auth: AuthService,
    private router: Router,
    private http: HttpClient,
    private theme: ThemeService,
    private sessionState: SessionStateService
  ) {}

  toggleTheme() {
    this.theme.toggle();
  }

  toggleSidebar() {
    this.sidebarCollapsed = !this.sidebarCollapsed;
    this.saveLayoutState();
  }

  ngOnInit() {
    const user = this.auth.currentUser;
    if (!user) { this.router.navigate(['/auth']); return; }
    this.isAdmin = user.role === 'ADMIN';
    this.isGuest = user.isGuest;
    this.userName    = user.name;
    this.userInitial = user.name?.charAt(0).toUpperCase() || '?';

    const saved = this.sessionState.get<{ activeTab?: Tab; sidebarCollapsed?: boolean; callbackPrefill?: string }>('main_layout');
    if (saved) {
      if (saved.activeTab) this.activeTab = saved.activeTab;
      if (typeof saved.sidebarCollapsed === 'boolean') this.sidebarCollapsed = saved.sidebarCollapsed;
      if (saved.callbackPrefill) this.callbackPrefill = saved.callbackPrefill;
    }

    this.checkServicesHealth();
    this.healthTimer = setInterval(() => this.checkServicesHealth(), 30000);
  }

  ngOnDestroy() {
    if (this.healthTimer) clearInterval(this.healthTimer);
  }

  private checkServicesHealth() {
    forkJoin({
      ai: this.http.get(`${environment.fastApiUrl}/api/health`).pipe(catchError(() => of(null))),
      spring: this.http.get(`${environment.springBootUrl}/actuator/health`).pipe(catchError(() => of(null)))
    }).subscribe(({ ai, spring }) => {
      if (ai && spring) {
        this.serviceStatus = 'online';
        this.serviceStatusTitle = 'All services connected (Auth + AI)';
      } else if (ai || spring) {
        this.serviceStatus = 'partial';
        this.serviceStatusTitle = ai ? 'AI connected; Spring Boot unreachable' : 'Auth connected; AI service unreachable';
      } else {
        this.serviceStatus = 'offline';
        this.serviceStatusTitle = 'Backend services unreachable';
      }
    });
  }

  setTab(tab: Tab) {
    this.activeTab = tab;
    this.saveLayoutState();
  }

  onFaqSelected(question: string) {
    this.activeTab = 'chat';
    this.saveLayoutState();
    setTimeout(() => this.chatRef?.sendFaq(question), 100);
  }

  onCallbackRequested(note: string) {
    this.callbackPrefill = note;
    this.activeTab = 'contact';
    this.saveLayoutState();
  }

  private saveLayoutState() {
    this.sessionState.set('main_layout', {
      activeTab: this.activeTab,
      sidebarCollapsed: this.sidebarCollapsed,
      callbackPrefill: this.callbackPrefill
    });
  }

  goAdmin()  { this.router.navigate(['/app/admin']); }

  logout() {
    this.auth.logout();
    this.router.navigate(['/auth']);
  }
}
