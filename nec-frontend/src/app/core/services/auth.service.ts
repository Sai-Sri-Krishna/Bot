import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SessionStateService } from './session-state.service';

export interface AuthUser {
  token: string;
  role: string;
  name: string;
  email: string;
  userId?: number | null;
  isGuest: boolean;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly BASE = environment.springBootUrl;
  private readonly TOKEN_KEY = 'nec_jwt';
  private readonly USER_KEY  = 'nec_user';

  private _user$ = new BehaviorSubject<AuthUser | null>(this.loadUser());
  user$ = this._user$.asObservable();

  constructor(private http: HttpClient, private sessionState: SessionStateService) {}

  get currentUser(): AuthUser | null { return this._user$.value; }

  get isLoggedIn(): boolean {
    if (!this._user$.value) return false;
    if (this.isTokenExpired(this.getToken())) {
      this.logout();
      return false;
    }
    return true;
  }

  login(email: string, password: string): Observable<any> {
    return this.http.post<any>(`${this.BASE}/api/auth/login`, { email, password }).pipe(
      tap(res => this.setSession(res, false))
    );
  }

  guestLogin(): Observable<any> {
    return this.http.post<any>(`${this.BASE}/api/auth/guest`, {}).pipe(
      tap(res => this.setSession(res, true))
    );
  }

  logout(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    this.sessionState.clearAll();
    this._user$.next(null);
  }

  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  private setSession(res: any, isGuest: boolean): void {
    const user: AuthUser = { ...res, isGuest };
    localStorage.setItem(this.TOKEN_KEY, res.token);
    localStorage.setItem(this.USER_KEY, JSON.stringify(user));
    this._user$.next(user);
  }

  private loadUser(): AuthUser | null {
    const token = localStorage.getItem(this.TOKEN_KEY);
    const raw = localStorage.getItem(this.USER_KEY);
    if (!raw || this.isTokenExpired(token)) {
      localStorage.removeItem(this.TOKEN_KEY);
      localStorage.removeItem(this.USER_KEY);
      return null;
    }
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  private isTokenExpired(token: string | null): boolean {
    if (!token) return true;
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return true;
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(base64));
      if (typeof payload.exp !== 'number') return true;
      return Date.now() >= payload.exp * 1000;
    } catch {
      return true;
    }
  }
}
