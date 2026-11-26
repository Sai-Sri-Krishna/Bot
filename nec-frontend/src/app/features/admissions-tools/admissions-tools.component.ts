import { Component, EventEmitter, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SessionStateService } from '../../core/services/session-state.service';

interface BranchInfo {
  name: string;
  totalSeats: number;
  convenerSeats: number;
  managementSeats: number;
  examNote: string;
}

type ProgramType = 'B.Tech' | 'B.Tech Lateral' | 'M.Tech' | 'MBA' | 'MCA';
type QuotaType = 'Convener' | 'Management' | 'NRI';

@Component({
  selector: 'app-admissions-tools',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="tools-wrapper">
      <div class="tools-header">
        <div>
          <h2>Admissions & Eligibility Tools</h2>
          <p>Check program eligibility, seat distribution, and indicative fee/scholarship breakdown at NEC</p>
        </div>
        <div class="tool-switcher">
          <button class="switch-btn" [class.active]="activeTool === 'predictor'" (click)="setTool('predictor')">
            🎯 Rank & Eligibility
          </button>
          <button class="switch-btn" [class.active]="activeTool === 'fees'" (click)="setTool('fees')">
            💰 Fee & Scholarship
          </button>
        </div>
      </div>

      <!-- Tool 1: Rank & Eligibility Predictor -->
      <div class="tool-grid" *ngIf="activeTool === 'predictor'">
        <section class="card form-card">
          <h3>Your Academic Profile</h3>

          <div class="field">
            <label>Program</label>
            <select [(ngModel)]="program" (ngModelChange)="onProgramChange()">
              <option value="B.Tech">B.Tech (4 Years)</option>
              <option value="B.Tech Lateral">B.Tech Lateral Entry (Diploma → 2nd Yr)</option>
              <option value="M.Tech">M.Tech (PG)</option>
              <option value="MBA">MBA (PG)</option>
              <option value="MCA">MCA (PG)</option>
            </select>
          </div>

          <div class="field">
            <label>{{ marksLabel }}</label>
            <input type="number" min="0" max="100" [(ngModel)]="marksPercent" (ngModelChange)="saveToolsState()" placeholder="e.g. 72"/>
          </div>

          <div class="field checkbox-row" *ngIf="program === 'B.Tech' || program === 'MCA'">
            <label class="check-label">
              <input type="checkbox" [(ngModel)]="hasRequiredMathPhysics" (ngModelChange)="saveToolsState()"/>
              <span *ngIf="program === 'B.Tech'">Studied Physics & Mathematics in 10+2</span>
              <span *ngIf="program === 'MCA'">Studied Mathematics in 10+2</span>
            </label>
          </div>

          <div class="field">
            <label>Entrance Exam Status</label>
            <select [(ngModel)]="entranceMode" (ngModelChange)="saveToolsState()">
              <option value="rank">Have Valid {{ requiredExamName }} Rank / Score</option>
              <option value="none">No Entrance Exam Rank (Direct / Management)</option>
            </select>
          </div>

          <div class="field" *ngIf="entranceMode === 'rank'">
            <label>{{ requiredExamName }} Rank (optional)</label>
            <input type="number" min="1" [(ngModel)]="entranceRank" (ngModelChange)="saveToolsState()" placeholder="e.g. 24500"/>
          </div>
        </section>

        <section class="card result-card">
          <div class="verdict-banner" [ngClass]="eligibilityStatus.tone">
            <span class="verdict-badge">{{ eligibilityStatus.badge }}</span>
            <h4>{{ eligibilityStatus.title }}</h4>
            <p>{{ eligibilityStatus.detail }}</p>
          </div>

          <div class="branches-section" *ngIf="eligibilityStatus.eligible">
            <div class="branches-head">
              <h4>Available {{ program === 'B.Tech Lateral' ? 'B.Tech' : program }} Branches & Intake</h4>
              <span>70% Convener • 30% Management</span>
            </div>
            <div class="branch-list">
              <div class="branch-row" *ngFor="let b of matchingBranches">
                <div class="branch-main">
                  <span class="branch-name">{{ b.name }}</span>
                  <span class="branch-note">{{ b.examNote }}</span>
                </div>
                <div class="branch-seats">
                  <span class="seat-total">{{ b.totalSeats }} seats</span>
                  <span class="seat-split">{{ b.convenerSeats }} Conv / {{ b.managementSeats }} Mgmt</span>
                </div>
                <button class="mini-ask-btn" (click)="askAi.emit('Tell me about ' + b.name + ' at NEC')" title="Ask AI">
                  Ask AI
                </button>
              </div>
            </div>
          </div>

          <div class="result-actions">
            <button class="action-btn primary" (click)="requestCallback.emit(program + ' Admissions Guidance')">
              📞 Request Admissions Callback
            </button>
            <button class="action-btn secondary" (click)="askAi.emit('What documents are required for ' + program + ' admission at NEC?')">
              📄 Document Checklist
            </button>
          </div>
        </section>
      </div>

      <!-- Tool 2: Fee & Scholarship Estimator -->
      <div class="tool-grid" *ngIf="activeTool === 'fees'">
        <section class="card form-card">
          <h3>Fee & Scholarship Options</h3>

          <div class="field">
            <label>Program</label>
            <select [(ngModel)]="feeProgram" (ngModelChange)="saveToolsState()">
              <option value="B.Tech">B.Tech</option>
              <option value="M.Tech">M.Tech</option>
              <option value="MBA">MBA</option>
              <option value="MCA">MCA</option>
            </select>
          </div>

          <div class="field">
            <label>Admission Quota</label>
            <select [(ngModel)]="feeQuota" (ngModelChange)="saveToolsState()">
              <option value="Convener">Convener Quota (70% — APSCHE Counselling)</option>
              <option value="Management">Management / B-Category Quota (30%)</option>
              <option value="NRI" *ngIf="feeProgram === 'B.Tech'">NRI Quota (Merit-Based)</option>
            </select>
          </div>

          <div class="field">
            <label>Scholarship / Fee Reimbursement</label>
            <select [(ngModel)]="scholarshipType" (ngModelChange)="saveToolsState()">
              <option value="jvd">Jagananna Vidya Deevena (Govt. Tuition Waiver)</option>
              <option value="merit">Merit / Need-Based College Assistance</option>
              <option value="none">No Scholarship</option>
            </select>
          </div>

          <div class="field checkbox-row">
            <label class="check-label">
              <input type="checkbox" [(ngModel)]="includeHostel" (ngModelChange)="saveToolsState()"/>
              <span>Include Campus Hostel (Wi-Fi, Dining, Laundry, 24/7 Security)</span>
            </label>
          </div>
        </section>

        <section class="card result-card">
          <div class="verdict-banner info">
            <span class="verdict-badge">INDICATIVE ESTIMATE</span>
            <h4>{{ feeProgram }} — {{ feeQuota }} Quota Summary</h4>
            <p>
              Tuition & hostel charges vary by academic year and APSCHE/college notifications.
              Confirm exact current-year fees with Admissions at <strong>915-468-6203</strong>.
            </p>
          </div>

          <div class="estimate-rows">
            <div class="est-row">
              <span>Tuition Fee Structure</span>
              <strong>{{ feeEstimate.tuitionText }}</strong>
            </div>
            <div class="est-row">
              <span>Scholarship Coverage</span>
              <strong class="highlight">{{ feeEstimate.scholarshipText }}</strong>
            </div>
            <div class="est-row">
              <span>Hostel & Dining</span>
              <strong>{{ includeHostel ? 'Included (Boys & Girls Hostels Available — Confirm Current Hostel Fee)' : 'Not Selected (Day Scholar)' }}</strong>
            </div>
            <div class="est-row total">
              <span>Estimated Annual Out-of-Pocket Tuition</span>
              <strong>{{ feeEstimate.indicativeRange }}</strong>
            </div>
          </div>

          <p class="disclaimer">
            * Indicative figures only. Official fee receipts and APSCHE Convener / B-Category schedules are issued by the NEC Admissions Office (admissions&#64;nrtec.in).
          </p>

          <div class="result-actions">
            <button class="action-btn primary" (click)="requestCallback.emit(feeProgram + ' (' + feeQuota + ' Quota) Exact Fee Quote')">
              📞 Request Exact Fee Quote
            </button>
            <button class="action-btn secondary" (click)="askAi.emit('Does NEC offer scholarships?')">
              🎓 Ask AI About Scholarships
            </button>
          </div>
        </section>
      </div>
    </div>
  `,
  styles: [`
    .tools-wrapper { height: 100%; overflow-y: auto; padding: 1.25rem; }
    .tools-wrapper::-webkit-scrollbar { width: 4px; }
    .tools-wrapper::-webkit-scrollbar-thumb { background: rgba(99,102,241,0.3); border-radius: 2px; }

    .tools-header {
      display: flex; align-items: center; justify-content: space-between;
      gap: 1rem; flex-wrap: wrap; margin-bottom: 1.25rem;
    }
    .tools-header h2 { font-size: 1.15rem; font-weight: 800; color: white; margin: 0 0 0.25rem; }
    .tools-header p  { font-size: 0.8rem; color: #64748b; margin: 0; }

    .tool-switcher { display: flex; gap: 0.45rem; }
    .switch-btn {
      padding: 0.48rem 0.9rem; border-radius: 99px;
      background: rgba(30,27,75,0.55); border: 1px solid rgba(99,102,241,0.22);
      color: #94a3b8; font-size: 0.78rem; font-weight: 700; cursor: pointer; transition: all 0.2s;
    }
    .switch-btn.active {
      background: linear-gradient(135deg, #6366f1, #8b5cf6); color: white; border-color: transparent;
    }

    .tool-grid {
      display: grid; grid-template-columns: 320px 1fr; gap: 1rem; align-items: start;
    }
    .card {
      background: rgba(15,23,42,0.75); border: 1px solid rgba(99,102,241,0.18);
      border-radius: 1rem; padding: 1.25rem; backdrop-filter: blur(12px);
    }
    .card h3 { font-size: 0.95rem; font-weight: 800; color: white; margin: 0 0 1rem; }

    .field { display: flex; flex-direction: column; gap: 0.35rem; margin-bottom: 0.95rem; }
    .field label { font-size: 0.75rem; font-weight: 600; color: #94a3b8; }
    .field input[type="number"], .field select {
      padding: 0.6rem 0.75rem; border-radius: 0.6rem;
      background: rgba(30,27,75,0.55); border: 1px solid rgba(99,102,241,0.22);
      color: white; font-size: 0.84rem; font-family: inherit;
    }
    .field input:focus, .field select:focus { outline: none; border-color: #6366f1; }
    .checkbox-row { margin-top: 0.25rem; }
    .check-label {
      display: flex; align-items: flex-start; gap: 0.5rem;
      font-size: 0.78rem; color: #cbd5e1; cursor: pointer; line-height: 1.4;
    }
    .check-label input { margin-top: 0.15rem; accent-color: #6366f1; }

    .verdict-banner {
      padding: 1rem; border-radius: 0.85rem; margin-bottom: 1rem;
      border: 1px solid rgba(99,102,241,0.25); background: rgba(30,27,75,0.45);
    }
    .verdict-banner.ok { border-color: rgba(16,185,129,0.35); background: rgba(16,185,129,0.1); }
    .verdict-banner.warn { border-color: rgba(245,158,11,0.35); background: rgba(245,158,11,0.1); }
    .verdict-banner.bad { border-color: rgba(239,68,68,0.35); background: rgba(239,68,68,0.1); }
    .verdict-badge {
      display: inline-block; font-size: 0.64rem; font-weight: 800; letter-spacing: 0.08em;
      padding: 0.15rem 0.55rem; border-radius: 99px; background: rgba(99,102,241,0.2); color: #a5b4fc;
      margin-bottom: 0.4rem;
    }
    .verdict-banner.ok .verdict-badge { background: rgba(16,185,129,0.2); color: #34d399; }
    .verdict-banner.warn .verdict-badge { background: rgba(245,158,11,0.2); color: #fbbf24; }
    .verdict-banner.bad .verdict-badge { background: rgba(239,68,68,0.2); color: #f87171; }
    .verdict-banner h4 { font-size: 0.98rem; font-weight: 800; color: white; margin: 0 0 0.3rem; }
    .verdict-banner p { font-size: 0.8rem; color: #cbd5e1; margin: 0; line-height: 1.5; }

    .branches-head {
      display: flex; justify-content: space-between; align-items: center;
      flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.65rem;
    }
    .branches-head h4 { font-size: 0.85rem; font-weight: 700; color: #e2e8f0; margin: 0; }
    .branches-head span { font-size: 0.7rem; color: #818cf8; font-weight: 600; }

    .branch-list {
      display: flex; flex-direction: column; gap: 0.45rem;
      max-height: 290px; overflow-y: auto; padding-right: 0.2rem; margin-bottom: 1rem;
    }
    .branch-row {
      display: flex; align-items: center; gap: 0.75rem;
      padding: 0.6rem 0.75rem; border-radius: 0.65rem;
      background: rgba(30,27,75,0.45); border: 1px solid rgba(99,102,241,0.14);
    }
    .branch-main { flex: 1; min-width: 0; }
    .branch-name { display: block; font-size: 0.82rem; font-weight: 700; color: #e2e8f0; }
    .branch-note { display: block; font-size: 0.7rem; color: #64748b; }
    .branch-seats { text-align: right; }
    .seat-total { display: block; font-size: 0.78rem; font-weight: 700; color: #a5b4fc; }
    .seat-split { display: block; font-size: 0.66rem; color: #64748b; }
    .mini-ask-btn {
      padding: 0.32rem 0.6rem; border-radius: 0.45rem;
      background: rgba(99,102,241,0.15); border: 1px solid rgba(99,102,241,0.3);
      color: #a5b4fc; font-size: 0.7rem; font-weight: 700; cursor: pointer; white-space: nowrap;
    }
    .mini-ask-btn:hover { background: rgba(99,102,241,0.3); color: white; }

    .estimate-rows { display: flex; flex-direction: column; gap: 0.55rem; margin-bottom: 0.9rem; }
    .est-row {
      display: flex; justify-content: space-between; align-items: center; gap: 1rem;
      padding: 0.65rem 0.8rem; border-radius: 0.6rem;
      background: rgba(30,27,75,0.45); border: 1px solid rgba(99,102,241,0.14);
      font-size: 0.8rem; color: #94a3b8;
    }
    .est-row strong { color: #e2e8f0; text-align: right; }
    .est-row strong.highlight { color: #34d399; }
    .est-row.total { border-color: rgba(99,102,241,0.35); background: rgba(99,102,241,0.12); }
    .est-row.total strong { color: #a5b4fc; font-size: 0.86rem; }
    .disclaimer { font-size: 0.71rem; color: #64748b; margin: 0 0 1rem; line-height: 1.45; }

    .result-actions { display: flex; gap: 0.6rem; flex-wrap: wrap; }
    .action-btn {
      padding: 0.6rem 0.95rem; border-radius: 0.65rem; font-size: 0.8rem; font-weight: 700;
      cursor: pointer; border: none; transition: opacity 0.2s;
    }
    .action-btn.primary {
      background: linear-gradient(135deg, #6366f1, #8b5cf6); color: white;
    }
    .action-btn.secondary {
      background: rgba(99,102,241,0.14); border: 1px solid rgba(99,102,241,0.28); color: #a5b4fc;
    }
    .action-btn:hover { opacity: 0.9; }

    @media (max-width: 900px) {
      .tool-grid { grid-template-columns: 1fr; }
    }

    /* Light Theme */
    :host-context([data-theme="light"]) .tools-header h2,
    :host-context([data-theme="light"]) .card h3,
    :host-context([data-theme="light"]) .verdict-banner h4,
    :host-context([data-theme="light"]) .branches-head h4,
    :host-context([data-theme="light"]) .branch-name,
    :host-context([data-theme="light"]) .est-row strong { color: #0f172a; }
    :host-context([data-theme="light"]) .tools-header p,
    :host-context([data-theme="light"]) .field label,
    :host-context([data-theme="light"]) .check-label,
    :host-context([data-theme="light"]) .verdict-banner p,
    :host-context([data-theme="light"]) .est-row { color: #334155; }
    :host-context([data-theme="light"]) .card {
      background: #ffffff; border-color: rgba(99,102,241,0.2);
      box-shadow: 0 4px 14px rgba(15,23,42,0.05);
    }
    :host-context([data-theme="light"]) .field input[type="number"],
    :host-context([data-theme="light"]) .field select,
    :host-context([data-theme="light"]) .branch-row,
    :host-context([data-theme="light"]) .est-row {
      background: #f8fafc; color: #0f172a; border-color: rgba(99,102,241,0.2);
    }
    :host-context([data-theme="light"]) .switch-btn { background: #ffffff; color: #475569; }
    :host-context([data-theme="light"]) .switch-btn.active { color: white; }
    :host-context([data-theme="light"]) .seat-total,
    :host-context([data-theme="light"]) .est-row.total strong { color: #4f46e5; }
  `]
})
export class AdmissionsToolsComponent implements OnInit {
  @Output() askAi = new EventEmitter<string>();
  @Output() requestCallback = new EventEmitter<string>();

  activeTool: 'predictor' | 'fees' = 'predictor';

  // Predictor state
  program: ProgramType = 'B.Tech';
  marksPercent = 70;
  hasRequiredMathPhysics = true;
  entranceMode: 'rank' | 'none' = 'rank';
  entranceRank: number | null = 25000;

  // Fee estimator state
  feeProgram: 'B.Tech' | 'M.Tech' | 'MBA' | 'MCA' = 'B.Tech';
  feeQuota: QuotaType = 'Convener';
  scholarshipType: 'jvd' | 'merit' | 'none' = 'jvd';
  includeHostel = false;

  constructor(private sessionState: SessionStateService) {}

  ngOnInit() {
    const saved = this.sessionState.get<any>('admissions_tools');
    if (saved) {
      this.activeTool = saved.activeTool ?? this.activeTool;
      this.program = saved.program ?? this.program;
      this.marksPercent = saved.marksPercent ?? this.marksPercent;
      this.hasRequiredMathPhysics = saved.hasRequiredMathPhysics ?? this.hasRequiredMathPhysics;
      this.entranceMode = saved.entranceMode ?? this.entranceMode;
      this.entranceRank = saved.entranceRank !== undefined ? saved.entranceRank : this.entranceRank;
      this.feeProgram = saved.feeProgram ?? this.feeProgram;
      this.feeQuota = saved.feeQuota ?? this.feeQuota;
      this.scholarshipType = saved.scholarshipType ?? this.scholarshipType;
      this.includeHostel = saved.includeHostel ?? this.includeHostel;
    }
  }

  setTool(tool: 'predictor' | 'fees') {
    this.activeTool = tool;
    this.saveToolsState();
  }

  private readonly btechBranches: BranchInfo[] = [
    { name: 'CSE (Computer Science & Engineering)', totalSeats: 720, convenerSeats: 504, managementSeats: 216, examNote: 'Highest intake branch' },
    { name: 'ECE (Electronics & Communication)', totalSeats: 360, convenerSeats: 252, managementSeats: 108, examNote: 'Core & VLSI pathways' },
    { name: 'CSE – Artificial Intelligence (AI)', totalSeats: 300, convenerSeats: 210, managementSeats: 90, examNote: 'Specialized AI curriculum' },
    { name: 'CSE – AI & Machine Learning', totalSeats: 240, convenerSeats: 168, managementSeats: 72, examNote: 'ML & deep learning focus' },
    { name: 'IT (Information Technology)', totalSeats: 120, convenerSeats: 84, managementSeats: 36, examNote: 'Software & cloud systems' },
    { name: 'CSE – Data Science', totalSeats: 120, convenerSeats: 84, managementSeats: 36, examNote: 'Analytics & big data' },
    { name: 'CSE – Cyber Security', totalSeats: 60, convenerSeats: 42, managementSeats: 18, examNote: 'Network & security' },
    { name: 'EEE (Electrical & Electronics)', totalSeats: 60, convenerSeats: 42, managementSeats: 18, examNote: 'Power & embedded systems' },
    { name: 'Mechanical Engineering', totalSeats: 60, convenerSeats: 42, managementSeats: 18, examNote: 'Design & manufacturing' },
    { name: 'Civil Engineering', totalSeats: 60, convenerSeats: 42, managementSeats: 18, examNote: 'Infrastructure & structural' },
  ];

  private readonly pgBranches: Record<'M.Tech' | 'MBA' | 'MCA', BranchInfo[]> = {
    'M.Tech': [
      { name: 'M.Tech – Computer Science (CSE)', totalSeats: 36, convenerSeats: 25, managementSeats: 11, examNote: 'GATE / PGECET counselling' },
      { name: 'M.Tech Specializations (VLSI, Structural, Thermal, Machine Design, Power & Industrial Drives, Digital Electronics)', totalSeats: 24, convenerSeats: 17, managementSeats: 7, examNote: '9–24 seats per specialization' },
    ],
    'MBA': [
      { name: 'Master of Business Administration (MBA)', totalSeats: 180, convenerSeats: 126, managementSeats: 54, examNote: 'APICET counselling (70%) / Management (30%)' },
    ],
    'MCA': [
      { name: 'Master of Computer Applications (MCA)', totalSeats: 180, convenerSeats: 126, managementSeats: 54, examNote: 'APICET counselling (70%) / Management (30%)' },
    ],
  };

  get marksLabel(): string {
    if (this.program === 'B.Tech') return '10+2 Overall Percentage (%)';
    if (this.program === 'B.Tech Lateral') return 'Diploma Percentage (%)';
    if (this.program === 'M.Tech') return 'B.E. / B.Tech Percentage (%)';
    return "Bachelor's Degree Percentage (%)";
  }

  get requiredExamName(): string {
    if (this.program === 'B.Tech') return 'AP EAPCET';
    if (this.program === 'B.Tech Lateral') return 'AP ECET';
    if (this.program === 'M.Tech') return 'GATE / PGECET';
    return 'APICET';
  }

  get matchingBranches(): BranchInfo[] {
    if (this.program === 'B.Tech' || this.program === 'B.Tech Lateral') {
      return this.btechBranches;
    }
    return this.pgBranches[this.program];
  }

  get eligibilityStatus(): { eligible: boolean; tone: string; badge: string; title: string; detail: string } {
    const marks = Number(this.marksPercent) || 0;
    const minMarks = this.program === 'B.Tech' ? 45 : 50;

    if (marks < minMarks) {
      return {
        eligible: false,
        tone: 'bad',
        badge: 'BELOW MINIMUM',
        title: `Minimum ${minMarks}% required for ${this.program}`,
        detail: `Standard eligibility requires at least ${minMarks}% in your qualifying exam. Contact the admissions office (915-468-6203) to check category relaxations if applicable.`
      };
    }

    if ((this.program === 'B.Tech' || this.program === 'MCA') && !this.hasRequiredMathPhysics) {
      return {
        eligible: false,
        tone: 'bad',
        badge: 'SUBJECT REQUIREMENT',
        title: this.program === 'B.Tech' ? 'Physics & Math in 10+2 required' : 'Mathematics in 10+2 required',
        detail: `Please confirm subject eligibility directly with the NEC Admissions Office before applying.`
      };
    }

    if (this.program === 'B.Tech Lateral') {
      return {
        eligible: true,
        tone: 'warn',
        badge: 'LATERAL ENTRY (ECET)',
        title: 'Eligible to apply for 2nd-Year Lateral Entry',
        detail: 'Diploma holders can join B.Tech 2nd year via AP ECET depending on branch seat availability — request a callback to confirm open seats.'
      };
    }

    if (this.entranceMode === 'none') {
      return {
        eligible: true,
        tone: 'warn',
        badge: 'MANAGEMENT QUOTA (30%)',
        title: `Eligible for ${this.program} Management / B-Category Quota`,
        detail: 'No entrance rank is needed for the 30% Management Quota — seats are allotted based on qualifying exam merit via admissions.nrtec.in.'
      };
    }

    const rankText = this.entranceRank ? ` (Rank #${this.entranceRank})` : '';
    return {
      eligible: true,
      tone: 'ok',
      badge: 'ELIGIBLE — BOTH QUOTAS',
      title: `Eligible for ${this.program} via ${this.requiredExamName}${rankText}`,
      detail: `You qualify for APSCHE Convener Counselling (70% seats) as well as Management Quota (30% seats). Final branch allotment depends on official counselling cutoffs.`
    };
  }

  get feeEstimate(): { tuitionText: string; scholarshipText: string; indicativeRange: string } {
    const indicativeBase: Record<string, Record<QuotaType, string>> = {
      'B.Tech': {
        'Convener': 'APSCHE-regulated annual tuition (~₹43,000–₹70,000 indicative)',
        'Management': 'B-Category merit tuition (confirm exact fee with office)',
        'NRI': 'NRI quota tuition per APSCHE norms (confirm with office)'
      },
      'M.Tech': {
        'Convener': 'APSCHE PGECET/GATE regulated tuition',
        'Management': 'Management quota PG tuition',
        'NRI': 'N/A'
      },
      'MBA': {
        'Convener': 'APSCHE APICET regulated tuition',
        'Management': 'Management quota MBA tuition',
        'NRI': 'N/A'
      },
      'MCA': {
        'Convener': 'APSCHE APICET regulated tuition',
        'Management': 'Management quota MCA tuition',
        'NRI': 'N/A'
      }
    };

    const tuitionText = indicativeBase[this.feeProgram]?.[this.feeQuota] ?? 'Check with Admissions Office';

    if (this.scholarshipType === 'jvd' && this.feeQuota === 'Convener') {
      return {
        tuitionText,
        scholarshipText: 'Eligible for full tuition reimbursement (Jagananna Vidya Deevena, subject to income norms)',
        indicativeRange: '₹0 net tuition (if JVD approved; university/exam & hostel fees separate)'
      };
    }

    if (this.scholarshipType === 'jvd' && this.feeQuota !== 'Convener') {
      return {
        tuitionText,
        scholarshipText: 'Jagananna Vidya Deevena applies only to Convener Quota (EAPCET/ICET) admissions',
        indicativeRange: 'Full quota tuition applies — check merit/need aid with office'
      };
    }

    if (this.scholarshipType === 'merit') {
      return {
        tuitionText,
        scholarshipText: 'Merit / need-based scholarship available based on qualifying marks & review',
        indicativeRange: 'Reduced tuition subject to scholarship approval'
      };
    }

    return {
      tuitionText,
      scholarshipText: 'None selected',
      indicativeRange: 'Standard quota tuition + applicable university/hostel fees'
    };
  }

  onProgramChange() {
    this.hasRequiredMathPhysics = true;
    this.saveToolsState();
  }

  saveToolsState() {
    this.sessionState.set('admissions_tools', {
      activeTool: this.activeTool,
      program: this.program,
      marksPercent: this.marksPercent,
      hasRequiredMathPhysics: this.hasRequiredMathPhysics,
      entranceMode: this.entranceMode,
      entranceRank: this.entranceRank,
      feeProgram: this.feeProgram,
      feeQuota: this.feeQuota,
      scholarshipType: this.scholarshipType,
      includeHostel: this.includeHostel
    });
  }
}

