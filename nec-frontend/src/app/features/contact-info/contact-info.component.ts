import { Component, Input, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InquiryService, InquiryRequest } from '../../core/services/inquiry.service';
import { SessionStateService } from '../../core/services/session-state.service';

interface ContactItem {
  icon: string; label: string; value: string; link?: string;
}

@Component({
  selector: 'app-contact-info',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="contact-wrapper">
      <div class="contact-header">
        <h2>Contact NEC</h2>
        <p>Reach the admissions team directly</p>
      </div>

      <div class="contact-body">
        <!-- Hero campus image -->
        <div class="campus-hero">
          <img src="/nec_contact_banner.jpg?v=2" alt="NEC Campus Group" class="campus-img"
               onerror="this.style.display='none'; this.nextElementSibling.style.display='flex'"/>
          <div class="campus-fallback" style="display:none">
            <span>🏛️ NEC Campus</span>
          </div>
          <div class="campus-label">
            <span>Narasaraopeta Engineering College</span>
            <span class="accred">AICTE • NAAC A+ • Autonomous</span>
          </div>
        </div>

        <!-- Contact grid -->
        <div class="contact-grid">
          <a class="contact-card"
             *ngFor="let item of contacts"
             [href]="item.link || '#'"
             [target]="item.link ? '_blank' : '_self'"
             [class.no-link]="!item.link">
            <div class="contact-icon" [innerHTML]="item.icon"></div>
            <div class="contact-details">
              <span class="contact-label">{{ item.label }}</span>
              <span class="contact-value">{{ item.value }}</span>
            </div>
            <svg *ngIf="item.link" class="arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/>
            </svg>
          </a>
        </div>

        <!-- Office Hours -->
        <div class="hours-card">
          <h3>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"/>
              <polyline points="12 6 12 12 16 14"/>
            </svg>
            Admissions Office Hours
          </h3>
          <div class="hours-grid">
            <div class="hour-row" *ngFor="let h of officeHours" [class.today]="h.isToday">
              <span class="day">{{ h.day }}</span>
              <div class="dots"></div>
              <span class="time">{{ h.time }}</span>
            </div>
          </div>
        </div>

        <!-- Departments -->
        <div class="dept-card">
          <h3>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
            Departments
          </h3>
          <div class="dept-grid">
            <div class="dept-chip" *ngFor="let d of departments">{{ d }}</div>
          </div>
        </div>

        <!-- Request Callback Form -->
        <div class="callback-card" id="callback-form-card">
          <h3>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
            </svg>
            Request an Admissions Callback
          </h3>
          <p class="cb-sub">Have questions on fees, lateral entry, or management seats? Leave your details and our admissions team will contact you.</p>

          <form class="cb-form" (ngSubmit)="submitCallback()" (input)="saveDraft()" (change)="saveDraft()">
            <div class="cb-row">
              <div class="cb-field">
                <label>Student / Parent Name *</label>
                <input id="cb-name" type="text" [(ngModel)]="form.studentName" name="studentName" placeholder="Full name"/>
              </div>
              <div class="cb-field">
                <label>Phone Number *</label>
                <input id="cb-phone" type="tel" [(ngModel)]="form.phone" name="phone" placeholder="+91 98765 43210"/>
              </div>
            </div>

            <div class="cb-row">
              <div class="cb-field">
                <label>Email (optional)</label>
                <input id="cb-email" type="email" [(ngModel)]="form.email" name="email" placeholder="student@example.com"/>
              </div>
              <div class="cb-field">
                <label>Program *</label>
                <select id="cb-program" [(ngModel)]="form.program" name="program">
                  <option value="B.Tech">B.Tech</option>
                  <option value="B.Tech Lateral">B.Tech Lateral Entry</option>
                  <option value="M.Tech">M.Tech</option>
                  <option value="MBA">MBA</option>
                  <option value="MCA">MCA</option>
                </select>
              </div>
            </div>

            <div class="cb-row">
              <div class="cb-field">
                <label>Preferred Branch (optional)</label>
                <input id="cb-branch" type="text" [(ngModel)]="form.preferredBranch" name="preferredBranch" placeholder="e.g. CSE, CSE-AI, ECE"/>
              </div>
              <div class="cb-field">
                <label>Quota Interest</label>
                <select id="cb-quota" [(ngModel)]="form.quotaInterest" name="quotaInterest">
                  <option value="Not Sure">Not Sure</option>
                  <option value="Convener (70%)">Convener Quota (70%)</option>
                  <option value="Management / B-Category (30%)">Management / B-Category (30%)</option>
                  <option value="NRI Quota">NRI Quota</option>
                </select>
              </div>
            </div>

            <div class="cb-field">
              <label>Notes / Question</label>
              <textarea id="cb-notes" rows="2" [(ngModel)]="form.notes" name="notes" placeholder="Share your rank, fee question, or preferred callback time..."></textarea>
            </div>

            <div class="cb-error" *ngIf="submitError">{{ submitError }}</div>
            <div class="cb-success" *ngIf="submitSuccess">{{ submitSuccess }}</div>

            <button id="cb-submit-btn" type="submit" class="cb-submit" [disabled]="submitting">
              {{ submitting ? 'Submitting...' : 'Submit Callback Request' }}
            </button>
          </form>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .contact-wrapper { height: 100%; overflow-y: auto; padding: 1.25rem; }
    .contact-wrapper::-webkit-scrollbar { width: 4px; }
    .contact-wrapper::-webkit-scrollbar-thumb { background: rgba(99,102,241,0.3); border-radius: 2px; }

    .contact-header { margin-bottom: 1.1rem; }
    .contact-header h2 { font-size: 1.1rem; font-weight: 800; color: white; margin: 0 0 0.2rem; }
    .contact-header p  { font-size: 0.8rem; color: #4b5563; margin: 0; }

    .contact-body { display: flex; flex-direction: column; gap: 0.9rem; }

    /* Campus hero */
    .campus-hero {
      position: relative; width: 100%; aspect-ratio: 16 / 9; max-height: 400px;
      border-radius: 1rem; overflow: hidden;
      border: 1px solid rgba(99,102,241,0.15); background: rgba(15,23,42,0.65);
      display: flex; align-items: center; justify-content: center;
    }
    .banner-logo {
      max-height: 80%; max-width: 80%; object-fit: contain !important;
      margin-bottom: 1.5rem; filter: drop-shadow(0 4px 12px rgba(99,102,241,0.2));
    }
    .campus-img { width: 100%; height: 100%; object-fit: cover; }
    .campus-fallback {
      width: 100%; height: 100%; background: rgba(30,27,75,0.7);
      display: flex; align-items: center; justify-content: center;
      font-size: 2rem;
    }
    .campus-label {
      position: absolute; bottom: 0; left: 0; right: 0;
      background: linear-gradient(0deg, rgba(0,0,0,0.8) 0%, transparent 100%);
      padding: 0.75rem 1rem;
      display: flex; flex-direction: column; gap: 0.15rem;
    }
    .campus-label span { font-size: 0.85rem; font-weight: 700; color: white; }
    .accred { font-size: 0.65rem !important; font-weight: 600 !important; color: #818cf8 !important; }

    /* Contact grid */
    .contact-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; }
    .contact-card {
      display: flex; align-items: center; gap: 0.7rem;
      background: rgba(15,23,42,0.7); border: 1px solid rgba(99,102,241,0.15);
      border-radius: 0.875rem; padding: 0.8rem 0.9rem;
      text-decoration: none; cursor: pointer;
      transition: border-color 0.2s, background 0.2s;
    }
    .contact-card:hover:not(.no-link) { border-color: rgba(99,102,241,0.4); background: rgba(99,102,241,0.07); }
    .contact-card.no-link { cursor: default; }
    .contact-icon {
      width: 2.25rem; height: 2.25rem; border-radius: 0.6rem; flex-shrink: 0;
      background: rgba(99,102,241,0.12); display: flex; align-items: center;
      justify-content: center; font-size: 1.1rem;
    }
    .contact-details { flex: 1; overflow: hidden; }
    .contact-label { display: block; font-size: 0.65rem; color: #4b5563; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; }
    .contact-value { display: block; font-size: 0.78rem; color: #e2e8f0; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .arrow { width: 0.85rem; height: 0.85rem; color: #4b5563; flex-shrink: 0; }

    /* Hours */
    .hours-card, .dept-card, .callback-card {
      background: rgba(15,23,42,0.7); border: 1px solid rgba(99,102,241,0.15);
      border-radius: 1rem; padding: 1.1rem;
    }
    .hours-card h3, .dept-card h3, .callback-card h3 {
      display: flex; align-items: center; gap: 0.5rem;
      font-size: 0.85rem; font-weight: 700; color: white; margin: 0 0 0.8rem;
    }
    .hours-card h3 svg, .dept-card h3 svg, .callback-card h3 svg { width: 1rem; height: 1rem; color: #818cf8; }
    .cb-sub { font-size: 0.76rem; color: #94a3b8; margin: -0.35rem 0 0.9rem; line-height: 1.45; }
    .cb-form { display: flex; flex-direction: column; gap: 0.7rem; }
    .cb-row { display: grid; grid-template-columns: 1fr 1fr; gap: 0.65rem; }
    .cb-field { display: flex; flex-direction: column; gap: 0.3rem; }
    .cb-field label { font-size: 0.72rem; font-weight: 600; color: #94a3b8; }
    .cb-field input, .cb-field select, .cb-field textarea {
      padding: 0.55rem 0.7rem; border-radius: 0.55rem;
      background: rgba(30,27,75,0.55); border: 1px solid rgba(99,102,241,0.22);
      color: white; font-size: 0.8rem; font-family: inherit;
    }
    .cb-field input:focus, .cb-field select:focus, .cb-field textarea:focus {
      outline: none; border-color: #6366f1;
    }
    .cb-error { font-size: 0.76rem; color: #f87171; }
    .cb-success { font-size: 0.76rem; color: #34d399; }
    .cb-submit {
      align-self: flex-start; padding: 0.6rem 1.15rem; border-radius: 0.6rem; border: none;
      background: linear-gradient(135deg, #6366f1, #8b5cf6); color: white;
      font-size: 0.82rem; font-weight: 700; cursor: pointer; transition: opacity 0.2s;
    }
    .cb-submit:disabled { opacity: 0.55; cursor: not-allowed; }
    .hours-grid { display: flex; flex-direction: column; gap: 0.45rem; }
    .hour-row {
      display: flex; align-items: center; gap: 0.5rem;
      font-size: 0.8rem;
    }
    .hour-row.today .day { color: #a5b4fc; font-weight: 700; }
    .hour-row.today .time { color: #a5b4fc; font-weight: 700; }
    .day  { width: 120px; color: #64748b; flex-shrink: 0; white-space: nowrap; }
    .time { color: #94a3b8; white-space: nowrap; }
    .dots { flex: 1; border-bottom: 1px dotted rgba(99,102,241,0.12); }

    /* Dept */
    .dept-grid { display: flex; flex-wrap: wrap; gap: 0.45rem; }
    .dept-chip {
      font-size: 0.7rem; font-weight: 600; color: #818cf8;
      background: rgba(99,102,241,0.1); border: 1px solid rgba(99,102,241,0.2);
      border-radius: 99px; padding: 0.25rem 0.75rem;
    }

    /* Responsiveness for mobile screens */
    @media (max-width: 580px) {
      .contact-grid, .cb-row { grid-template-columns: 1fr !important; }
      .contact-card { padding: 0.7rem; }
      .campus-hero { aspect-ratio: 16 / 9; }
    }

    /* Light Theme */
    :host-context([data-theme="light"]) .contact-header h2 { color: #0f172a; }
    :host-context([data-theme="light"]) .contact-header p  { color: #475569; }
    :host-context([data-theme="light"]) .contact-card,
    :host-context([data-theme="light"]) .hours-card,
    :host-context([data-theme="light"]) .dept-card,
    :host-context([data-theme="light"]) .callback-card {
      background: #ffffff; border-color: rgba(99,102,241,0.2);
      box-shadow: 0 2px 10px rgba(15,23,42,0.05);
    }
    :host-context([data-theme="light"]) .contact-value,
    :host-context([data-theme="light"]) .hours-card h3,
    :host-context([data-theme="light"]) .dept-card h3,
    :host-context([data-theme="light"]) .callback-card h3 { color: #0f172a; }
    :host-context([data-theme="light"]) .cb-sub,
    :host-context([data-theme="light"]) .cb-field label { color: #475569; }
    :host-context([data-theme="light"]) .cb-field input,
    :host-context([data-theme="light"]) .cb-field select,
    :host-context([data-theme="light"]) .cb-field textarea {
      background: #f8fafc; color: #0f172a; border-color: rgba(99,102,241,0.25);
    }
    :host-context([data-theme="light"]) .time { color: #334155; }
    :host-context([data-theme="light"]) .dept-chip { color: #4f46e5; background: #eef2ff; }
  `]
})
export class ContactInfoComponent implements OnInit, OnChanges {
  @Input() prefillNote = '';

  form: InquiryRequest = {
    studentName: '',
    phone: '',
    email: '',
    program: 'B.Tech',
    preferredBranch: '',
    quotaInterest: 'Not Sure',
    notes: ''
  };
  submitting = false;
  submitError = '';
  submitSuccess = '';

  constructor(private inquiryService: InquiryService, private sessionState: SessionStateService) {}

  ngOnInit() {
    const saved = this.sessionState.get<InquiryRequest>('contact_draft');
    if (saved) {
      this.form = { ...this.form, ...saved };
    }
    if (this.prefillNote) {
      this.form.notes = this.prefillNote;
      this.saveDraft();
    }
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['prefillNote'] && this.prefillNote) {
      this.form.notes = this.prefillNote;
      this.saveDraft();
    }
  }

  saveDraft() {
    this.sessionState.set('contact_draft', this.form);
  }

  submitCallback() {
    this.submitError = '';
    this.submitSuccess = '';
    if (!this.form.studentName.trim() || !this.form.phone.trim()) {
      this.submitError = 'Please enter your name and phone number.';
      return;
    }
    this.submitting = true;
    this.inquiryService.submit(this.form).subscribe({
      next: () => {
        this.submitting = false;
        this.submitSuccess = 'Request submitted! Our admissions office will reach out shortly.';
        this.form = {
          studentName: '',
          phone: '',
          email: '',
          program: 'B.Tech',
          preferredBranch: '',
          quotaInterest: 'Not Sure',
          notes: ''
        };
        this.sessionState.remove('contact_draft');
      },
      error: (err) => {
        this.submitting = false;
        this.submitError = err?.error?.message || 'Could not submit request. Verify backend connection.';
      }
    });
  }
  contacts: ContactItem[] = [
    {
      icon: '📞',
      label: 'Phone (Admissions)',
      value: '+91 915-468-6203',
      link: 'tel:+919154686203'
    },
    {
      icon: '📧',
      label: 'Email',
      value: 'admissions@nrtec.in',
      link: 'mailto:admissions@nrtec.in'
    },
    {
      icon: '🌐',
      label: 'Website',
      value: 'www.nrtec.in',
      link: 'https://www.nrtec.in'
    },
    {
      icon: '📍',
      label: 'Location',
      value: 'Narasaraopeta, AP',
      link: 'https://maps.google.com/?q=Narasaraopeta+Engineering+College'
    },
    {
      icon: '📘',
      label: 'Facebook',
      value: 'nrtenggcollege',
      link: 'https://www.facebook.com/nrtenggcollege/'
    },
    {
      icon: '📸',
      label: 'Instagram',
      value: 'nrtec',
      link: 'https://www.instagram.com/nrtec/'
    }
  ];

  officeHours = [
    { day: 'Monday – Friday', time: '9:00 AM – 5:00 PM', isToday: this.isWeekday() },
    { day: 'Saturday',        time: '9:00 AM – 1:00 PM', isToday: this.isSaturday() },
    { day: 'Sunday',          time: 'Closed',             isToday: this.isSunday() },
  ];

  departments = [
    'CSE', 'CSE – AI', 'CSE – AI & ML', 'CSE – Cyber Security',
    'CSE – Data Science', 'ECE', 'EEE', 'IT', 'Civil', 'Mechanical',
    'MBA', 'MCA', 'M.Tech'
  ];

  private isWeekday() { const d = new Date().getDay(); return d >= 1 && d <= 5; }
  private isSaturday() { return new Date().getDay() === 6; }
  private isSunday()   { return new Date().getDay() === 0; }
}
