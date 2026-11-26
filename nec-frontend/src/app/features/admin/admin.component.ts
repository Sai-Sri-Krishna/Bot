import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { AuthService } from '../../core/services/auth.service';
import { ThemeService } from '../../core/services/theme.service';
import { InquiryService, InquiryDto } from '../../core/services/inquiry.service';
import { SessionStateService } from '../../core/services/session-state.service';
import { environment } from '../../../environments/environment';

interface FaqEntry {
  id: number; question: string; answer: string; category: string; aliases: string[];
}
interface FaqRequest { question: string; answer: string; category: string; aliases: string[]; }
interface SessionSummary {
  id: number; isGuest: boolean; userEmail: string; startedAt: string; messageCount: number;
}
interface SessionMessage {
  id: number; sender: string; text: string; source?: string; matchedFaqId?: number; createdAt: string;
}
interface UnmatchedQuery {
  question: string; lastSource: string; count: number; lastAskedAt: string;
}
interface AnalyticsSummary {
  totalSessions: number; totalMessages: number; totalFaqs: number; totalInquiries: number;
  localAnswers: number; geminiAnswers: number; fallbackAnswers: number;
  unmatchedQueries: UnmatchedQuery[];
}
interface AdminUserSummary {
  id: number; name: string; email: string; role: string; createdAt: string;
}

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="admin-shell">
      <!-- Header -->
      <header class="admin-header">
        <div class="header-left">
          <button class="back-btn" (click)="goBack()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>
            </svg>
            Back to Chat
          </button>
          <h1 class="admin-title">Admin Panel</h1>
        </div>
        <div class="admin-tabs">
          <button class="tab-pill" [class.active]="activeTab === 'faqs'" (click)="setAdminTab('faqs')">
            FAQ Management
          </button>
          <button class="tab-pill" [class.active]="activeTab === 'sessions'" (click)="openSessionsTab()">
            Chat Sessions
          </button>
          <button class="tab-pill" [class.active]="activeTab === 'inquiries'" (click)="openInquiriesTab()">
            Callback Inquiries
          </button>
          <button class="tab-pill" [class.active]="activeTab === 'analytics'" (click)="openAnalyticsTab()">
            Analytics
          </button>
          <button class="tab-pill" [class.active]="activeTab === 'users'" (click)="openUsersTab()">
            Admin Users
          </button>
          <button class="tab-pill" (click)="theme.toggle()">
            {{ theme.isLight ? '🌙 Dark' : '☀️ Light' }}
          </button>
        </div>
      </header>

      <div class="admin-body" *ngIf="activeTab === 'faqs'">
        <!-- Left: Form -->
        <aside class="form-panel">
          <h2>{{ editingId ? 'Edit FAQ' : 'Add New FAQ' }}</h2>

          <div class="form-group">
            <label>Question *</label>
            <textarea id="admin-question" [(ngModel)]="form.question" rows="3" placeholder="Enter the question..."></textarea>
          </div>

          <div class="form-group">
            <label>Answer *</label>
            <textarea id="admin-answer" [(ngModel)]="form.answer" rows="5" placeholder="Enter the answer..."></textarea>
          </div>

          <div class="form-group">
            <label>Category</label>
            <select id="admin-category" [(ngModel)]="form.category">
              <option *ngFor="let c of availableCategories" [value]="c">{{ c }}</option>
            </select>
          </div>

          <div class="form-group">
            <label>Aliases (one per line)</label>
            <textarea id="admin-aliases" [(ngModel)]="aliasesText" rows="4" placeholder="Enter alternative questions, one per line..."></textarea>
          </div>

          <div class="form-error" *ngIf="formError">{{ formError }}</div>
          <div class="form-success" *ngIf="formSuccess">{{ formSuccess }}</div>

          <div class="form-actions">
            <button class="btn-save" (click)="save()" [disabled]="saving">
              {{ saving ? 'Saving...' : (editingId ? 'Update FAQ' : 'Add FAQ') }}
            </button>
            <button class="btn-cancel" *ngIf="editingId" (click)="cancelEdit()">Cancel</button>
          </div>
        </aside>

        <!-- Right: Table -->
        <section class="table-panel">
          <div class="table-toolbar">
            <input id="admin-search" class="search-input" [(ngModel)]="searchTerm"
                   (ngModelChange)="filterFaqs()" placeholder="Search FAQs..."/>
            <span class="count">{{ filteredFaqs.length }} entries</span>
            <button *ngIf="selectedFaqIds.size > 0"
                    class="bulk-del-btn"
                    (click)="confirmBulkDelete()">
              Delete Selected ({{ selectedFaqIds.size }})
            </button>
            <button *ngIf="selectedFaqIds.size > 0"
                    class="refresh-btn"
                    (click)="clearSelection()">
              Clear
            </button>
            <button class="refresh-btn" (click)="exportFaqs()" [disabled]="!faqs.length">Export JSON</button>
            <label class="refresh-btn" style="cursor:pointer;">
              Import JSON
              <input type="file" accept=".json,application/json" (change)="importFaqs($event)" hidden/>
            </label>
          </div>

          <div class="loading-state" *ngIf="loading">
            <div class="skeleton" *ngFor="let i of [1,2,3,4]"></div>
          </div>

          <div class="table-scroll" *ngIf="!loading">
            <table class="faq-table">
              <thead>
                <tr>
                  <th class="chk-col">
                    <input type="checkbox"
                           class="faq-chk"
                           aria-label="Select all visible FAQs"
                           [checked]="allFilteredSelected"
                           [indeterminate]="someFilteredSelected"
                           [disabled]="filteredFaqs.length === 0"
                           (change)="toggleSelectAllFiltered($any($event.target).checked)" />
                  </th>
                  <th>Question</th>
                  <th>Category</th>
                  <th>Aliases</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let faq of filteredFaqs"
                    [class.editing]="editingId === faq.id"
                    [class.selected-row]="selectedFaqIds.has(faq.id)">
                  <td class="chk-col">
                    <input type="checkbox"
                           class="faq-chk"
                           [attr.aria-label]="'Select FAQ ' + faq.question"
                           [checked]="selectedFaqIds.has(faq.id)"
                           (change)="toggleFaqSelection(faq.id, $any($event.target).checked)" />
                  </td>
                  <td class="q-cell">
                    <span>{{ faq.question }}</span>
                    <p class="answer-preview">{{ faq.answer | slice:0:80 }}{{ faq.answer.length > 80 ? '...' : '' }}</p>
                  </td>
                  <td><span class="cat-badge">{{ faq.category }}</span></td>
                  <td class="alias-count">{{ faq.aliases.length }}</td>
                  <td class="actions-cell">
                    <button class="edit-btn" (click)="editFaq(faq)" title="Edit">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                      </svg>
                    </button>
                    <button class="del-btn" (click)="confirmDelete(faq)" title="Delete">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                        <path d="M10 11v6"/><path d="M14 11v6"/>
                        <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                      </svg>
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
            <div class="empty" *ngIf="filteredFaqs.length === 0">No entries found.</div>
          </div>
        </section>
      </div>

      <!-- Chat Sessions Tab -->
      <div class="admin-body" *ngIf="activeTab === 'sessions'">
        <aside class="sessions-list-panel">
          <div class="sessions-toolbar">
            <h2>Saved Sessions ({{ sessions.length }})</h2>
            <button class="refresh-btn" (click)="loadSessions()" [disabled]="sessionsLoading">
              {{ sessionsLoading ? 'Loading...' : 'Refresh' }}
            </button>
          </div>
          <div class="sessions-scroll">
            <div class="session-item"
                 *ngFor="let s of sessions"
                 [class.selected]="selectedSession?.id === s.id"
                 (click)="selectSession(s)">
              <div class="session-top">
                <span class="session-user">{{ s.isGuest ? 'Guest User' : s.userEmail }}</span>
                <span class="session-count">{{ s.messageCount }} msgs</span>
              </div>
              <div class="session-meta">
                <span>Session #{{ s.id }}</span>
                <span>{{ s.startedAt | date:'short' }}</span>
              </div>
            </div>
            <div class="empty" *ngIf="!sessionsLoading && sessions.length === 0">No chat sessions recorded yet.</div>
          </div>
        </aside>

        <section class="transcript-panel">
          <div class="transcript-empty" *ngIf="!selectedSession">
            Select a session on the left to inspect its conversation transcript.
          </div>
          <ng-container *ngIf="selectedSession">
            <div class="transcript-header">
              <div>
                <h2>Session #{{ selectedSession.id }} — {{ selectedSession.isGuest ? 'Guest' : selectedSession.userEmail }}</h2>
                <p>Started {{ selectedSession.startedAt | date:'medium' }}</p>
              </div>
              <span class="count">{{ sessionMessages.length }} messages</span>
            </div>
            <div class="transcript-scroll" *ngIf="!messagesLoading">
              <div class="transcript-msg"
                   *ngFor="let m of sessionMessages"
                   [class.is-user]="m.sender === 'USER'">
                <div class="msg-head">
                  <span class="msg-sender">{{ m.sender }}</span>
                  <span class="msg-source" *ngIf="m.source">{{ m.source }}</span>
                  <span class="msg-time">{{ m.createdAt | date:'shortTime' }}</span>
                </div>
                <p class="msg-text">{{ m.text }}</p>
              </div>
              <div class="empty" *ngIf="sessionMessages.length === 0">No messages in this session.</div>
            </div>
            <div class="loading-state" *ngIf="messagesLoading">
              <div class="skeleton" *ngFor="let i of [1,2,3]"></div>
            </div>
          </ng-container>
        </section>
      </div>

      <!-- Callback Inquiries Tab -->
      <div class="admin-body" *ngIf="activeTab === 'inquiries'">
        <section class="table-panel">
          <div class="table-toolbar">
            <h2 style="font-size: 0.95rem; font-weight: 800; color: inherit; margin: 0;">
              Callback Inquiries ({{ inquiries.length }})
            </h2>
            <div style="display:flex; gap:0.5rem; margin-left:auto; align-items:center;">
              <select class="search-input" style="flex:0 0 auto; width:auto;" [(ngModel)]="inquiryFilter">
                <option value="ALL">All Statuses</option>
                <option value="NEW">NEW</option>
                <option value="CONTACTED">CONTACTED</option>
                <option value="RESOLVED">RESOLVED</option>
              </select>
              <button class="refresh-btn" (click)="loadInquiries()" [disabled]="inquiriesLoading">
                {{ inquiriesLoading ? 'Loading...' : 'Refresh' }}
              </button>
            </div>
          </div>

          <div class="table-scroll" *ngIf="!inquiriesLoading">
            <table class="faq-table">
              <thead>
                <tr>
                  <th>Student / Parent</th>
                  <th>Program & Quota</th>
                  <th>Notes</th>
                  <th>Submitted</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let inq of filteredInquiries">
                  <td class="q-cell">
                    <span>{{ inq.studentName }}</span>
                    <p class="answer-preview">📞 {{ inq.phone }} <span *ngIf="inq.email">• {{ inq.email }}</span></p>
                  </td>
                  <td>
                    <span class="cat-badge">{{ inq.program }}</span>
                    <p class="answer-preview">{{ inq.preferredBranch || 'Any branch' }} • {{ inq.quotaInterest }}</p>
                  </td>
                  <td class="q-cell">
                    <p class="answer-preview" style="margin:0;">{{ inq.notes || '—' }}</p>
                  </td>
                  <td class="alias-count" style="text-align:left; font-size:0.75rem;">
                    {{ inq.createdAt | date:'short' }}
                  </td>
                  <td>
                    <select class="status-select"
                            [ngModel]="inq.status"
                            (ngModelChange)="changeInquiryStatus(inq, $event)">
                      <option value="NEW">NEW</option>
                      <option value="CONTACTED">CONTACTED</option>
                      <option value="RESOLVED">RESOLVED</option>
                    </select>
                  </td>
                </tr>
              </tbody>
            </table>
            <div class="empty" *ngIf="filteredInquiries.length === 0">No callback inquiries found.</div>
          </div>
        </section>
      </div>

      <!-- Analytics Tab -->
      <div class="admin-body" *ngIf="activeTab === 'analytics'">
        <section class="table-panel">
          <div class="table-toolbar">
            <h2 style="font-size:0.95rem; font-weight:800; color:inherit; margin:0;">
              Unanswered & AI Fallback Analytics
            </h2>
            <button class="refresh-btn" style="margin-left:auto;" (click)="loadAnalytics()" [disabled]="analyticsLoading">
              {{ analyticsLoading ? 'Loading...' : 'Refresh' }}
            </button>
          </div>

          <div class="kpi-grid" *ngIf="analytics">
            <div class="kpi-card">
              <span class="kpi-label">Total FAQs</span>
              <strong class="kpi-val">{{ analytics.totalFaqs }}</strong>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Chat Sessions</span>
              <strong class="kpi-val">{{ analytics.totalSessions }}</strong>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Local FAQ Hits</span>
              <strong class="kpi-val ok">{{ analytics.localAnswers }}</strong>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Gemini / Fallback</span>
              <strong class="kpi-val warn">{{ analytics.geminiAnswers }} / {{ analytics.fallbackAnswers }}</strong>
            </div>
            <div class="kpi-card">
              <span class="kpi-label">Callback Inquiries</span>
              <strong class="kpi-val">{{ analytics.totalInquiries }}</strong>
            </div>
          </div>

          <div class="table-scroll" *ngIf="!analyticsLoading && analytics">
            <table class="faq-table">
              <thead>
                <tr>
                  <th>User Query (Missed Local FAQ)</th>
                  <th>Last Source</th>
                  <th>Times Asked</th>
                  <th>Last Asked</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let uq of analytics.unmatchedQueries">
                  <td class="q-cell"><span>{{ uq.question }}</span></td>
                  <td><span class="cat-badge">{{ uq.lastSource }}</span></td>
                  <td class="alias-count">{{ uq.count }}</td>
                  <td class="alias-count" style="text-align:left; font-size:0.75rem;">{{ uq.lastAskedAt | date:'short' }}</td>
                  <td>
                    <button class="refresh-btn" (click)="promoteToFaq(uq.question)">+ Create FAQ</button>
                  </td>
                </tr>
              </tbody>
            </table>
            <div class="empty" *ngIf="analytics.unmatchedQueries.length === 0">No unmatched queries recorded yet.</div>
          </div>
        </section>
      </div>

      <!-- Admin Users Tab -->
      <div class="admin-body" *ngIf="activeTab === 'users'">
        <aside class="form-panel">
          <h2>Create Admin Account</h2>
          <div class="form-group">
            <label>Full Name *</label>
            <input class="search-input" type="text" [(ngModel)]="newAdmin.name" placeholder="Staff Name"/>
          </div>
          <div class="form-group">
            <label>Email *</label>
            <input class="search-input" type="email" [(ngModel)]="newAdmin.email" placeholder="staff@nrtec.in"/>
          </div>
          <div class="form-group">
            <label>Password (min 4 chars) *</label>
            <input class="search-input" type="password" [(ngModel)]="newAdmin.password" placeholder="Enter password"/>
          </div>
          <div class="form-error" *ngIf="userError">{{ userError }}</div>
          <div class="form-success" *ngIf="userSuccess">{{ userSuccess }}</div>
          <button class="btn-save" style="width:100%;" (click)="createAdminUser()" [disabled]="userSaving">
            {{ userSaving ? 'Creating...' : 'Add Admin User' }}
          </button>
        </aside>

        <section class="table-panel">
          <div class="table-toolbar">
            <h2 style="font-size:0.95rem; font-weight:800; color:inherit; margin:0;">
              Admin Users ({{ adminUsers.length }})
            </h2>
            <button class="refresh-btn" style="margin-left:auto;" (click)="loadUsers()" [disabled]="usersLoading">
              {{ usersLoading ? 'Loading...' : 'Refresh' }}
            </button>
          </div>
          <div class="table-scroll" *ngIf="!usersLoading">
            <table class="faq-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Created</th>
                  <th>Reset Password</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let u of adminUsers">
                  <td class="q-cell"><span>{{ u.name }}</span></td>
                  <td class="q-cell"><span>{{ u.email }}</span></td>
                  <td><span class="cat-badge">{{ u.role }}</span></td>
                  <td class="alias-count" style="text-align:left; font-size:0.75rem;">{{ u.createdAt | date:'short' }}</td>
                  <td>
                    <div style="display:flex; gap:0.35rem; align-items:center;">
                      <input class="search-input" style="padding:0.3rem 0.5rem; width:130px;"
                             type="password" [(ngModel)]="passwordDrafts[u.id]" placeholder="New pass"/>
                      <button class="refresh-btn" (click)="resetUserPassword(u)">Update</button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <!-- Delete confirm dialog -->
      <div class="modal-overlay" *ngIf="deleteTarget" (click)="cancelDelete()">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <h3>Delete FAQ?</h3>
          <p>"{{ deleteTarget.question }}"</p>
          <div class="modal-actions">
            <button class="btn-danger" (click)="doDelete()">Delete</button>
            <button class="btn-cancel-sm" (click)="cancelDelete()">Cancel</button>
          </div>
        </div>
      </div>

      <!-- Bulk delete confirm dialog -->
      <div class="modal-overlay" *ngIf="bulkDeleteConfirmOpen" (click)="cancelBulkDelete()">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <h3>Delete {{ selectedFaqIds.size }} Selected FAQ{{ selectedFaqIds.size === 1 ? '' : 's' }}?</h3>
          <p>This will permanently remove the selected FAQ entries and their aliases from the database.</p>
          <div class="modal-actions">
            <button class="btn-danger" [disabled]="bulkDeleting" (click)="doBulkDelete()">
              {{ bulkDeleting ? 'Deleting...' : 'Delete Selected' }}
            </button>
            <button class="btn-cancel-sm" [disabled]="bulkDeleting" (click)="cancelBulkDelete()">Cancel</button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .admin-shell {
      display: flex; flex-direction: column; height: 100vh; overflow: hidden;
      background: radial-gradient(ellipse at 20% 30%, #1e1b4b 0%, #0f172a 60%, #0d1117 100%);
    }
    .admin-header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 1rem 1.5rem; background: rgba(15,23,42,0.9); border-bottom: 1px solid rgba(99,102,241,0.15);
      backdrop-filter: blur(10px);
    }
    .header-left { display: flex; align-items: center; gap: 1rem; }
    .back-btn {
      display: flex; align-items: center; gap: 0.4rem;
      background: rgba(99,102,241,0.1); border: 1px solid rgba(99,102,241,0.25);
      border-radius: 0.5rem; color: #818cf8; padding: 0.4rem 0.8rem; font-size: 0.82rem;
      cursor: pointer; transition: background 0.2s;
    }
    .back-btn svg { width: 0.9rem; height: 0.9rem; }
    .back-btn:hover { background: rgba(99,102,241,0.2); }
    .admin-title { font-size: 1.1rem; font-weight: 800; color: white; margin: 0; }
    .admin-tabs { display: flex; gap: 0.5rem; }
    .tab-pill {
      font-size: 0.75rem; font-weight: 700; color: #94a3b8; background: rgba(30,27,75,0.6);
      padding: 0.38rem 0.85rem; border-radius: 99px; border: 1px solid rgba(99,102,241,0.2);
      cursor: pointer; transition: all 0.2s;
    }
    .tab-pill.active {
      color: white; background: linear-gradient(135deg, #6366f1, #8b5cf6); border-color: transparent;
    }
    .admin-body { display: flex; flex: 1; overflow: hidden; gap: 0; }
    /* Form panel */
    .form-panel {
      width: 320px; min-width: 320px; overflow-y: auto;
      padding: 1.5rem; border-right: 1px solid rgba(99,102,241,0.12);
      background: rgba(15,23,42,0.5);
    }
    .form-panel::-webkit-scrollbar { width: 4px; }
    .form-panel::-webkit-scrollbar-thumb { background: rgba(99,102,241,0.3); border-radius: 2px; }
    .form-panel h2 { font-size: 0.95rem; font-weight: 800; color: white; margin: 0 0 1.25rem; }
    .form-group { display: flex; flex-direction: column; gap: 0.35rem; margin-bottom: 1rem; }
    .form-group label { font-size: 0.75rem; font-weight: 600; color: #64748b; letter-spacing: 0.04em; }
    .form-group textarea, .form-group select {
      background: rgba(30,27,75,0.5); border: 1px solid rgba(99,102,241,0.2);
      border-radius: 0.625rem; color: white; font-size: 0.82rem; padding: 0.6rem 0.75rem;
      resize: vertical; font-family: inherit;
    }
    .form-group textarea:focus, .form-group select:focus { outline: none; border-color: #6366f1; }
    .form-group select { cursor: pointer; }
    .form-error   { font-size: 0.78rem; color: #f87171; margin-bottom: 0.75rem; }
    .form-success { font-size: 0.78rem; color: #34d399; margin-bottom: 0.75rem; }
    .form-actions { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .btn-save {
      flex: 1; padding: 0.7rem; background: linear-gradient(135deg, #6366f1, #8b5cf6);
      border: none; border-radius: 0.625rem; color: white; font-size: 0.85rem; font-weight: 700; cursor: pointer;
      transition: opacity 0.2s;
    }
    .btn-save:disabled { opacity: 0.5; cursor: not-allowed; }
    .btn-cancel { padding: 0.7rem 1rem; background: rgba(239,68,68,0.1); border: 1px solid rgba(239,68,68,0.3); border-radius: 0.625rem; color: #f87171; font-size: 0.85rem; cursor: pointer; }
    /* Table panel */
    .table-panel { flex: 1; display: flex; flex-direction: column; overflow: hidden; padding: 1.25rem; }
    .table-toolbar { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 1rem; flex-wrap: wrap; }
    .search-input {
      flex: 1; padding: 0.6rem 0.9rem;
      background: rgba(30,27,75,0.5); border: 1px solid rgba(99,102,241,0.2);
      border-radius: 0.625rem; color: white; font-size: 0.82rem;
    }
    .search-input:focus { outline: none; border-color: #6366f1; }
    .search-input::placeholder { color: #374151; }
    .count { font-size: 0.75rem; color: #4b5563; white-space: nowrap; }
    .skeleton { height: 2.75rem; background: linear-gradient(90deg, rgba(99,102,241,0.07) 25%, rgba(99,102,241,0.14) 50%, rgba(99,102,241,0.07) 75%); background-size: 200% 100%; animation: shimmer 1.4s infinite; border-radius: 0.5rem; margin-bottom: 0.5rem; }
    @keyframes shimmer { 0%{background-position:200%} 100%{background-position:-200%} }
    .table-scroll { overflow-y: auto; flex: 1; border-radius: 0.75rem; border: 1px solid rgba(99,102,241,0.12); }
    .table-scroll::-webkit-scrollbar { width: 4px; }
    .table-scroll::-webkit-scrollbar-thumb { background: rgba(99,102,241,0.3); border-radius: 2px; }
    .faq-table { width: 100%; border-collapse: collapse; }
    .faq-table thead { background: rgba(30,27,75,0.8); position: sticky; top: 0; }
    .faq-table th { padding: 0.65rem 0.85rem; font-size: 0.73rem; font-weight: 700; color: #64748b; text-align: left; border-bottom: 1px solid rgba(99,102,241,0.12); letter-spacing: 0.05em; text-transform: uppercase; }
    .faq-table td { padding: 0.65rem 0.85rem; border-bottom: 1px solid rgba(99,102,241,0.07); vertical-align: top; }
    .faq-table tr:hover td { background: rgba(99,102,241,0.04); }
    .faq-table tr.selected-row td { background: rgba(99,102,241,0.1); }
    .faq-table tr.editing td { background: rgba(99,102,241,0.08); }
    .chk-col { width: 2.25rem; text-align: center; vertical-align: middle !important; }
    .faq-chk { width: 1rem; height: 1rem; accent-color: #6366f1; cursor: pointer; vertical-align: middle; }
    .bulk-del-btn {
      background: rgba(239,68,68,0.15); border: 1px solid rgba(239,68,68,0.4);
      color: #fca5a5; border-radius: 0.5rem; padding: 0.35rem 0.75rem;
      font-size: 0.75rem; font-weight: 700; cursor: pointer; transition: background 0.15s; white-space: nowrap;
    }
    .bulk-del-btn:hover { background: rgba(239,68,68,0.28); }
    .q-cell span { font-size: 0.83rem; color: #e2e8f0; font-weight: 500; display: block; }
    .answer-preview { font-size: 0.73rem; color: #4b5563; margin: 0.15rem 0 0; }
    .cat-badge { font-size: 0.68rem; font-weight: 700; color: #818cf8; background: rgba(99,102,241,0.12); padding: 0.15rem 0.5rem; border-radius: 99px; white-space: nowrap; }
    .alias-count { font-size: 0.8rem; color: #64748b; text-align: center; }
    .actions-cell { white-space: nowrap; }
    .edit-btn, .del-btn {
      width: 1.75rem; height: 1.75rem; border-radius: 0.4rem; border: none;
      display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: background 0.15s;
    }
    .edit-btn svg, .del-btn svg { width: 0.85rem; height: 0.85rem; }
    .edit-btn { background: rgba(99,102,241,0.12); color: #818cf8; margin-right: 0.3rem; }
    .edit-btn:hover { background: rgba(99,102,241,0.25); }
    .del-btn { background: rgba(239,68,68,0.1); color: #f87171; }
    .del-btn:hover { background: rgba(239,68,68,0.2); }
    .empty { padding: 2rem; text-align: center; color: #374151; font-size: 0.85rem; }
    /* Modal */
    .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 100; }
    .modal-box { background: #0f172a; border: 1px solid rgba(99,102,241,0.3); border-radius: 1rem; padding: 2rem; max-width: 400px; width: 90%; }
    .modal-box h3 { font-size: 1.1rem; color: white; margin: 0 0 0.5rem; }
    .modal-box p  { font-size: 0.88rem; color: #94a3b8; margin: 0 0 1.5rem; }
    .modal-actions { display: flex; gap: 0.75rem; justify-content: flex-end; }
    .btn-danger   { padding: 0.6rem 1.2rem; background: #ef4444; border: none; border-radius: 0.5rem; color: white; font-weight: 700; cursor: pointer; }
    .btn-cancel-sm{ padding: 0.6rem 1.2rem; background: rgba(99,102,241,0.1); border: 1px solid rgba(99,102,241,0.3); border-radius: 0.5rem; color: #a5b4fc; cursor: pointer; }
    /* Sessions tab */
    .sessions-list-panel {
      width: 340px; min-width: 340px; display: flex; flex-direction: column;
      border-right: 1px solid rgba(99,102,241,0.12); background: rgba(15,23,42,0.5); padding: 1.25rem;
    }
    .sessions-toolbar { display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem; }
    .sessions-toolbar h2 { font-size: 0.95rem; font-weight: 800; color: white; margin: 0; }
    .refresh-btn {
      background: rgba(99,102,241,0.12); border: 1px solid rgba(99,102,241,0.25);
      color: #a5b4fc; border-radius: 0.5rem; padding: 0.35rem 0.7rem; font-size: 0.75rem; cursor: pointer;
    }
    .sessions-scroll { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 0.5rem; }
    .session-item {
      padding: 0.75rem 0.85rem; border-radius: 0.75rem; cursor: pointer;
      border: 1px solid rgba(99,102,241,0.12); background: rgba(30,27,75,0.35); transition: border-color 0.2s, background 0.2s;
    }
    .session-item:hover { border-color: rgba(99,102,241,0.35); }
    .session-item.selected { border-color: #6366f1; background: rgba(99,102,241,0.14); }
    .session-top { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; margin-bottom: 0.25rem; }
    .session-user { font-size: 0.82rem; font-weight: 600; color: #e2e8f0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .session-count { font-size: 0.7rem; color: #818cf8; background: rgba(99,102,241,0.14); padding: 0.1rem 0.45rem; border-radius: 99px; }
    .session-meta { display: flex; justify-content: space-between; font-size: 0.7rem; color: #64748b; }
    .transcript-panel { flex: 1; display: flex; flex-direction: column; padding: 1.25rem; overflow: hidden; }
    .transcript-empty { margin: auto; color: #64748b; font-size: 0.88rem; }
    .transcript-header {
      display: flex; justify-content: space-between; align-items: center;
      padding-bottom: 0.9rem; margin-bottom: 1rem; border-bottom: 1px solid rgba(99,102,241,0.12);
    }
    .transcript-header h2 { font-size: 0.98rem; color: white; margin: 0 0 0.2rem; }
    .transcript-header p { font-size: 0.75rem; color: #64748b; margin: 0; }
    .transcript-scroll { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 0.7rem; }
    .transcript-msg {
      padding: 0.8rem 1rem; border-radius: 0.75rem;
      background: rgba(30,27,75,0.55); border: 1px solid rgba(99,102,241,0.15);
    }
    .transcript-msg.is-user { background: rgba(99,102,241,0.12); border-color: rgba(99,102,241,0.28); }
    .msg-head { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.35rem; font-size: 0.7rem; }
    .msg-sender { font-weight: 800; color: #a5b4fc; }
    .msg-source { color: #34d399; background: rgba(16,185,129,0.12); padding: 0.1rem 0.4rem; border-radius: 99px; }
    .msg-time { color: #64748b; margin-left: auto; }
    .msg-text { margin: 0; font-size: 0.84rem; line-height: 1.55; color: #e2e8f0; white-space: pre-wrap; }
    .status-select {
      padding: 0.3rem 0.55rem; border-radius: 0.45rem;
      background: rgba(30,27,75,0.65); border: 1px solid rgba(99,102,241,0.3);
      color: #e2e8f0; font-size: 0.74rem; font-weight: 700; cursor: pointer;
    }
    .kpi-grid {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 0.75rem; margin-bottom: 1rem;
    }
    .kpi-card {
      padding: 0.9rem 1rem; border-radius: 0.85rem;
      background: rgba(30,27,75,0.45); border: 1px solid rgba(99,102,241,0.18);
    }
    .kpi-label { display: block; font-size: 0.7rem; color: #94a3b8; font-weight: 600; margin-bottom: 0.3rem; }
    .kpi-val { font-size: 1.25rem; font-weight: 800; color: white; }
    .kpi-val.ok { color: #34d399; }
    .kpi-val.warn { color: #fbbf24; }

    /* Light Theme */
    :host-context([data-theme="light"]) .admin-shell {
      background: radial-gradient(ellipse at 20% 30%, #e0e7ff 0%, #f1f5f9 60%, #f8fafc 100%);
    }
    :host-context([data-theme="light"]) .admin-header,
    :host-context([data-theme="light"]) .form-panel,
    :host-context([data-theme="light"]) .sessions-list-panel {
      background: rgba(255,255,255,0.92); border-color: rgba(99,102,241,0.16);
    }
    :host-context([data-theme="light"]) .admin-title,
    :host-context([data-theme="light"]) .form-panel h2,
    :host-context([data-theme="light"]) .sessions-toolbar h2,
    :host-context([data-theme="light"]) .transcript-header h2,
    :host-context([data-theme="light"]) .q-cell span,
    :host-context([data-theme="light"]) .session-user,
    :host-context([data-theme="light"]) .msg-text { color: #0f172a; }
    :host-context([data-theme="light"]) .form-group textarea,
    :host-context([data-theme="light"]) .form-group select,
    :host-context([data-theme="light"]) .search-input,
    :host-context([data-theme="light"]) .session-item,
    :host-context([data-theme="light"]) .transcript-msg,
    :host-context([data-theme="light"]) .status-select {
      background: #ffffff; color: #0f172a; border-color: rgba(99,102,241,0.2);
    }
    :host-context([data-theme="light"]) .faq-table thead { background: #eef2ff; }
    :host-context([data-theme="light"]) .modal-box { background: #ffffff; }
    :host-context([data-theme="light"]) .modal-box h3 { color: #0f172a; }
    :host-context([data-theme="light"]) .kpi-card { background: #ffffff; border-color: rgba(99,102,241,0.2); }
    :host-context([data-theme="light"]) .kpi-val { color: #0f172a; }
    :host-context([data-theme="light"]) .bulk-del-btn { background: #fee2e2; border-color: #fca5a5; color: #b91c1c; }
    :host-context([data-theme="light"]) .bulk-del-btn:hover { background: #fecaca; }

    /* Mobile & Tablet responsiveness */
    @media (max-width: 900px) {
      .admin-shell { height: auto; min-height: 100dvh; overflow-y: auto; }
      .admin-header { flex-direction: column; align-items: stretch; gap: 0.75rem; padding: 0.85rem 1rem; }
      .header-left { justify-content: space-between; }
      .admin-tabs { overflow-x: auto; flex-wrap: nowrap; padding-bottom: 0.2rem; -webkit-overflow-scrolling: touch; }
      .tab-pill { white-space: nowrap; flex-shrink: 0; }
      .admin-body { flex-direction: column; overflow: visible; }
      .form-panel {
        width: 100%; min-width: 0; overflow: visible;
        border-right: none; border-bottom: 1px solid rgba(99,102,241,0.12);
        padding: 1rem;
      }
      .sessions-list-panel {
        width: 100%; min-width: 0; max-height: 280px;
        border-right: none; border-bottom: 1px solid rgba(99,102,241,0.12);
        padding: 1rem;
      }
      .table-panel, .transcript-panel { overflow: visible; padding: 1rem; }
      .table-scroll { overflow-x: auto; -webkit-overflow-scrolling: touch; }
      .faq-table { min-width: 560px; }
      .form-group textarea, .form-group select, .search-input { font-size: 16px; }
    }
  `]
})
export class AdminComponent implements OnInit {
  activeTab: 'faqs' | 'sessions' | 'inquiries' | 'analytics' | 'users' = 'faqs';
  faqs: FaqEntry[] = [];
  filteredFaqs: FaqEntry[] = [];
  loading  = true;
  saving   = false;
  searchTerm  = '';
  editingId: number | null = null;
  deleteTarget: FaqEntry | null = null;
  selectedFaqIds = new Set<number>();
  bulkDeleteConfirmOpen = false;
  bulkDeleting = false;
  formError   = '';
  formSuccess = '';
  aliasesText = '';

  sessions: SessionSummary[] = [];
  selectedSession: SessionSummary | null = null;
  sessionMessages: SessionMessage[] = [];
  sessionsLoading = false;
  messagesLoading = false;

  inquiries: InquiryDto[] = [];
  inquiriesLoading = false;
  inquiryFilter: 'ALL' | 'NEW' | 'CONTACTED' | 'RESOLVED' = 'ALL';

  analytics: AnalyticsSummary | null = null;
  analyticsLoading = false;

  adminUsers: AdminUserSummary[] = [];
  usersLoading = false;
  userSaving = false;
  userError = '';
  userSuccess = '';
  newAdmin = { name: '', email: '', password: '' };
  passwordDrafts: Record<number, string> = {};

  get availableCategories(): string[] {
    const set = new Set<string>(this.categories);
    for (const f of this.faqs) {
      if (f.category?.trim()) set.add(f.category.trim());
    }
    if (this.form.category?.trim()) set.add(this.form.category.trim());
    return Array.from(set);
  }

  get filteredInquiries(): InquiryDto[] {
    if (this.inquiryFilter === 'ALL') return this.inquiries;
    return this.inquiries.filter(i => i.status === this.inquiryFilter);
  }

  categories = ['Admissions', 'Courses', 'Quota & Fees', 'Campus & Support'];
  form: FaqRequest = { question: '', answer: '', category: 'Admissions', aliases: [] };

  private readonly BASE = environment.springBootUrl;

  constructor(
    private auth: AuthService,
    private http: HttpClient,
    private router: Router,
    public theme: ThemeService,
    private inquiryService: InquiryService,
    private sessionState: SessionStateService
  ) {}

  ngOnInit() {
    if (!this.auth.currentUser || this.auth.currentUser.role !== 'ADMIN') {
      this.router.navigate(['/app/chat']);
      return;
    }
    this.load();
    const savedTab = this.sessionState.get<typeof this.activeTab>('admin_tab');
    if (savedTab && savedTab !== 'faqs') {
      if (savedTab === 'sessions') this.openSessionsTab();
      else if (savedTab === 'inquiries') this.openInquiriesTab();
      else if (savedTab === 'analytics') this.openAnalyticsTab();
      else if (savedTab === 'users') this.openUsersTab();
    }
  }

  setAdminTab(tab: typeof this.activeTab) {
    this.activeTab = tab;
    this.sessionState.set('admin_tab', tab);
  }

  load() {
    this.loading = true;
    this.http.get<FaqEntry[]>(`${this.BASE}/api/faqs`).subscribe({
      next: (data) => {
        this.faqs = data;
        this.selectedFaqIds.clear();
        this.filterFaqs();
        this.loading = false;
      },
      error: () => this.loading = false
    });
  }

  filterFaqs() {
    const s = this.searchTerm.toLowerCase();
    this.filteredFaqs = this.faqs.filter(f =>
      f.question.toLowerCase().includes(s) || f.category.toLowerCase().includes(s));
  }

  get allFilteredSelected(): boolean {
    return this.filteredFaqs.length > 0 && this.filteredFaqs.every(f => this.selectedFaqIds.has(f.id));
  }

  get someFilteredSelected(): boolean {
    return this.filteredFaqs.some(f => this.selectedFaqIds.has(f.id)) && !this.allFilteredSelected;
  }

  toggleSelectAllFiltered(checked: boolean) {
    if (checked) {
      this.filteredFaqs.forEach(f => this.selectedFaqIds.add(f.id));
    } else {
      this.filteredFaqs.forEach(f => this.selectedFaqIds.delete(f.id));
    }
  }

  toggleFaqSelection(id: number, checked: boolean) {
    if (checked) {
      this.selectedFaqIds.add(id);
    } else {
      this.selectedFaqIds.delete(id);
    }
  }

  clearSelection() {
    this.selectedFaqIds.clear();
  }

  editFaq(faq: FaqEntry) {
    this.editingId = faq.id;
    this.form = { question: faq.question, answer: faq.answer, category: faq.category, aliases: faq.aliases };
    this.aliasesText = faq.aliases.join('\n');
    this.formError = ''; this.formSuccess = '';
  }

  cancelEdit() {
    this.editingId = null;
    this.form = { question: '', answer: '', category: 'Admissions', aliases: [] };
    this.aliasesText = '';
    this.formError = ''; this.formSuccess = '';
  }

  save() {
    this.formError = ''; this.formSuccess = '';
    if (!this.form.question.trim() || !this.form.answer.trim()) {
      this.formError = 'Question and Answer are required.'; return;
    }
    this.form.aliases = this.aliasesText.split('\n').map(a => a.trim()).filter(Boolean);
    this.saving = true;

    const req = this.editingId
      ? this.http.put<FaqEntry>(`${this.BASE}/api/faqs/${this.editingId}`, this.form)
      : this.http.post<FaqEntry>(`${this.BASE}/api/faqs`, this.form);

    req.subscribe({
      next: (saved) => {
        this.saving = false;
        if (this.editingId) {
          const idx = this.faqs.findIndex(f => f.id === this.editingId);
          if (idx >= 0) this.faqs[idx] = saved;
        } else {
          this.faqs.unshift(saved);
        }
        this.filteredFaqs = [...this.faqs];
        this.formSuccess = this.editingId ? 'FAQ updated!' : 'FAQ added!';
        this.cancelEdit();
      },
      error: () => { this.saving = false; this.formError = 'Save failed. Check backend connection.'; }
    });
  }

  confirmDelete(faq: FaqEntry) { this.deleteTarget = faq; }
  cancelDelete()               { this.deleteTarget = null; }

  doDelete() {
    if (!this.deleteTarget) return;
    const id = this.deleteTarget.id;
    this.http.delete(`${this.BASE}/api/faqs/${id}`).subscribe({
      next: () => {
        this.faqs = this.faqs.filter(f => f.id !== id);
        this.filteredFaqs = this.filteredFaqs.filter(f => f.id !== id);
        this.selectedFaqIds.delete(id);
        if (this.editingId === id) {
          this.cancelEdit();
        }
        this.deleteTarget = null;
      },
      error: () => { this.deleteTarget = null; }
    });
  }

  confirmBulkDelete() {
    if (this.selectedFaqIds.size === 0) return;
    this.bulkDeleteConfirmOpen = true;
  }

  cancelBulkDelete() {
    if (this.bulkDeleting) return;
    this.bulkDeleteConfirmOpen = false;
  }

  doBulkDelete() {
    const ids = Array.from(this.selectedFaqIds);
    if (!ids.length) return;
    this.bulkDeleting = true;
    this.formError = '';
    this.formSuccess = '';
    this.http.post<{ deletedCount: number }>(`${this.BASE}/api/faqs/bulk-delete`, { ids }).subscribe({
      next: (res) => {
        const removed = new Set(ids);
        this.faqs = this.faqs.filter(f => !removed.has(f.id));
        this.filteredFaqs = this.filteredFaqs.filter(f => !removed.has(f.id));
        if (this.editingId !== null && removed.has(this.editingId)) {
          this.cancelEdit();
        }
        this.selectedFaqIds.clear();
        this.bulkDeleting = false;
        this.bulkDeleteConfirmOpen = false;
        this.formSuccess = `Deleted ${res.deletedCount} FAQ${res.deletedCount === 1 ? '' : 's'}.`;
      },
      error: () => {
        this.bulkDeleting = false;
        this.bulkDeleteConfirmOpen = false;
        this.formError = 'Bulk delete failed. Check backend connection.';
      }
    });
  }

  goBack() { this.router.navigate(['/app/chat']); }

  openSessionsTab() {
    this.setAdminTab('sessions');
    if (!this.sessions.length) {
      this.loadSessions();
    }
  }

  loadSessions() {
    this.sessionsLoading = true;
    this.http.get<SessionSummary[]>(`${this.BASE}/api/sessions`).subscribe({
      next: (data) => {
        this.sessions = data;
        this.sessionsLoading = false;
      },
      error: () => { this.sessionsLoading = false; }
    });
  }

  selectSession(session: SessionSummary) {
    this.selectedSession = session;
    this.messagesLoading = true;
    this.sessionMessages = [];
    this.http.get<SessionMessage[]>(`${this.BASE}/api/sessions/${session.id}/messages`).subscribe({
      next: (msgs) => {
        this.sessionMessages = msgs;
        this.messagesLoading = false;
      },
      error: () => { this.messagesLoading = false; }
    });
  }

  openInquiriesTab() {
    this.setAdminTab('inquiries');
    if (!this.inquiries.length) {
      this.loadInquiries();
    }
  }

  loadInquiries() {
    this.inquiriesLoading = true;
    this.inquiryService.getAll().subscribe({
      next: (list) => {
        this.inquiries = list;
        this.inquiriesLoading = false;
      },
      error: () => { this.inquiriesLoading = false; }
    });
  }

  changeInquiryStatus(inq: InquiryDto, status: 'NEW' | 'CONTACTED' | 'RESOLVED') {
    this.inquiryService.updateStatus(inq.id, status).subscribe({
      next: (updated) => { inq.status = updated.status; },
      error: () => {}
    });
  }

  openAnalyticsTab() {
    this.setAdminTab('analytics');
    if (!this.analytics) {
      this.loadAnalytics();
    }
  }

  loadAnalytics() {
    this.analyticsLoading = true;
    this.http.get<AnalyticsSummary>(`${this.BASE}/api/sessions/analytics`).subscribe({
      next: (data) => {
        this.analytics = data;
        this.analyticsLoading = false;
      },
      error: () => { this.analyticsLoading = false; }
    });
  }

  promoteToFaq(question: string) {
    this.cancelEdit();
    this.form.question = question;
    this.setAdminTab('faqs');
  }

  exportFaqs() {
    const payload = this.faqs.map(f => ({
      question: f.question,
      answer: f.answer,
      category: f.category,
      aliases: f.aliases || []
    }));
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nec-faqs-export.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  importFaqs(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.formError = '';
    this.formSuccess = '';
    file.text().then(raw => {
      try {
        const parsed = JSON.parse(raw);
        const rawList: unknown[] | null = Array.isArray(parsed)
          ? parsed
          : (parsed && typeof parsed === 'object'
              ? (Array.isArray((parsed as any).faqs) ? (parsed as any).faqs
                : Array.isArray((parsed as any).entries) ? (parsed as any).entries
                : Array.isArray((parsed as any).items) ? (parsed as any).items
                : Array.isArray((parsed as any).data) ? (parsed as any).data
                : null)
              : null);

        if (!rawList) {
          this.formError = 'Invalid JSON structure: expected a FAQ array or an object with a "faqs" array.';
          return;
        }

        const normalized: FaqRequest[] = rawList
          .filter((item): item is Record<string, any> => !!item && typeof item === 'object')
          .map(item => {
            const aliasList = Array.isArray(item['aliases']) ? item['aliases'] : [];
            const keywordList = Array.isArray(item['keywords']) ? item['keywords'] : [];
            const mergedAliases = Array.from(new Set(
              [...aliasList, ...keywordList]
                .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
                .map(v => v.trim())
            ));
            return {
              question: String(item['question'] ?? '').trim(),
              answer: String(item['answer'] ?? '').trim(),
              category: String(item['category'] ?? '').trim() || 'Admissions',
              aliases: mergedAliases
            };
          })
          .filter(item => item.question.length > 0 && item.answer.length > 0);

        if (normalized.length === 0) {
          this.formError = 'No valid FAQ entries (with question and answer) found in JSON.';
          return;
        }

        this.http.post<{ importedCount: number; skippedCount: number; imported: FaqEntry[] }>(
          `${this.BASE}/api/faqs/import`,
          normalized
        ).subscribe({
          next: (res) => {
            this.formSuccess = `Imported ${res.importedCount} FAQs (${res.skippedCount} skipped).`;
            this.load();
          },
          error: () => { this.formError = 'Bulk import failed. Check backend connection or field lengths.'; }
        });
      } catch {
        this.formError = 'Invalid JSON file: syntax error while parsing JSON.';
      } finally {
        input.value = '';
      }
    });
  }

  openUsersTab() {
    this.setAdminTab('users');
    if (!this.adminUsers.length) {
      this.loadUsers();
    }
  }

  loadUsers() {
    this.usersLoading = true;
    this.http.get<AdminUserSummary[]>(`${this.BASE}/api/users`).subscribe({
      next: (list) => {
        this.adminUsers = list;
        this.usersLoading = false;
      },
      error: () => { this.usersLoading = false; }
    });
  }

  createAdminUser() {
    this.userError = '';
    this.userSuccess = '';
    if (!this.newAdmin.name.trim() || !this.newAdmin.email.trim() || this.newAdmin.password.length < 4) {
      this.userError = 'Name, valid email, and password (min 4 chars) are required.';
      return;
    }
    this.userSaving = true;
    this.http.post<AdminUserSummary>(`${this.BASE}/api/users`, this.newAdmin).subscribe({
      next: (created) => {
        this.userSaving = false;
        this.adminUsers = [...this.adminUsers, created];
        this.newAdmin = { name: '', email: '', password: '' };
        this.userSuccess = `Created admin account: ${created.email}`;
      },
      error: (err) => {
        this.userSaving = false;
        this.userError = err?.error?.message || 'Could not create user (email may already exist).';
      }
    });
  }

  resetUserPassword(u: AdminUserSummary) {
    this.userError = '';
    this.userSuccess = '';
    const nextPass = (this.passwordDrafts[u.id] || '').trim();
    if (nextPass.length < 4) {
      this.userError = 'Password must be at least 4 characters.';
      return;
    }
    this.http.put(`${this.BASE}/api/users/${u.id}/password`, { password: nextPass }).subscribe({
      next: () => {
        this.passwordDrafts[u.id] = '';
        this.userSuccess = `Password updated for ${u.email}`;
      },
      error: () => { this.userError = 'Failed to update password.'; }
    });
  }
}
