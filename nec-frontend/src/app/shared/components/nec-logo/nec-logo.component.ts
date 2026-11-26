import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-nec-logo',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="nec-logo" [ngClass]="size">
      <div class="logo-icon" [ngClass]="iconClass">
        <img src="/favicon.ico" alt="NEC Logo" class="logo-img" />
      </div>
      <div class="logo-text">
        <span class="logo-title">NEC</span>
        <span class="logo-subtitle">Voice Assistant</span>
        <span class="logo-sub2">Narasaraopeta Engineering College</span>
      </div>
    </div>
  `,
  styles: [`
    .nec-logo {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      color: #818cf8;
    }
    .logo-icon svg { width: 100%; height: 100%; }
    .logo-img {
      width: 100%;
      height: 100%;
      object-fit: contain;
      border-radius: 0.75rem;
      display: block;
    }
    .logo-title {
      font-size: 1.25rem;
      font-weight: 900;
      color: white;
      letter-spacing: -0.03em;
      display: block;
      line-height: 1.1;
    }
    .logo-subtitle {
      font-size: 0.65rem;
      font-weight: 700;
      color: #818cf8;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      display: block;
    }
    .logo-sub2 {
      font-size: 0.55rem;
      color: #64748b;
      display: block;
      letter-spacing: 0.05em;
    }
    /* Size variants */
    .nec-logo.sm .logo-icon { width: 2.5rem; height: 2.5rem; }
    .nec-logo.sm .logo-title { font-size: 1rem; }
    .nec-logo.md .logo-icon { width: 3.5rem; height: 3.5rem; }
    .nec-logo.md .logo-title { font-size: 1.1rem; }
    .nec-logo.lg .logo-icon { width: 5rem; height: 5rem; }
    .nec-logo.lg .logo-title { font-size: 1.5rem; }
    .nec-logo.lg .logo-subtitle { font-size: 0.7rem; }
  `]
})
export class NecLogoComponent {
  @Input() size: 'sm' | 'md' | 'lg' = 'md';
  @Input() iconClass = '';
}
