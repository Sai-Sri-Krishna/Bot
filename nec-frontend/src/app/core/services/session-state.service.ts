import { Injectable } from '@angular/core';

/**
 * Persists active workspace/session state in browser sessionStorage so data
 * survives page reloads (F5) across all tabs and automatically clears when
 * the browser tab/app is closed or when the user signs out.
 */
@Injectable({ providedIn: 'root' })
export class SessionStateService {
  private readonly PREFIX = 'nec_state_';

  get<T>(key: string): T | null {
    try {
      const raw = sessionStorage.getItem(this.PREFIX + key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }

  set<T>(key: string, value: T): void {
    try {
      sessionStorage.setItem(this.PREFIX + key, JSON.stringify(value));
    } catch {}
  }

  remove(key: string): void {
    try {
      sessionStorage.removeItem(this.PREFIX + key);
    } catch {}
  }

  clearAll(): void {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith(this.PREFIX)) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach(k => sessionStorage.removeItem(k));
    } catch {}
  }
}

