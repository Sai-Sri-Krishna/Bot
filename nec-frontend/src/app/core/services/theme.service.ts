import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type ThemeMode = 'dark' | 'light';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly STORAGE_KEY = 'nec_theme';
  private _theme$ = new BehaviorSubject<ThemeMode>(this.loadInitialTheme());
  theme$ = this._theme$.asObservable();

  constructor() {
    this.applyTheme(this._theme$.value);
  }

  get currentTheme(): ThemeMode {
    return this._theme$.value;
  }

  get isLight(): boolean {
    return this._theme$.value === 'light';
  }

  toggle(): void {
    const next: ThemeMode = this._theme$.value === 'dark' ? 'light' : 'dark';
    this.setTheme(next);
  }

  setTheme(theme: ThemeMode): void {
    this._theme$.next(theme);
    localStorage.setItem(this.STORAGE_KEY, theme);
    this.applyTheme(theme);
  }

  private loadInitialTheme(): ThemeMode {
    const saved = localStorage.getItem(this.STORAGE_KEY);
    return saved === 'light' ? 'light' : 'dark';
  }

  private applyTheme(theme: ThemeMode): void {
    document.documentElement.setAttribute('data-theme', theme);
  }
}

