import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface InquiryRequest {
  studentName: string;
  phone: string;
  email?: string;
  program: string;
  preferredBranch?: string;
  quotaInterest: string;
  notes?: string;
}

export interface InquiryDto {
  id: number;
  studentName: string;
  phone: string;
  email?: string;
  program: string;
  preferredBranch?: string;
  quotaInterest: string;
  notes?: string;
  status: 'NEW' | 'CONTACTED' | 'RESOLVED';
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class InquiryService {
  private readonly BASE = environment.springBootUrl;

  constructor(private http: HttpClient) {}

  submit(req: InquiryRequest): Observable<InquiryDto> {
    return this.http.post<InquiryDto>(`${this.BASE}/api/inquiries`, req);
  }

  getAll(): Observable<InquiryDto[]> {
    return this.http.get<InquiryDto[]>(`${this.BASE}/api/inquiries`);
  }

  updateStatus(id: number, status: 'NEW' | 'CONTACTED' | 'RESOLVED'): Observable<InquiryDto> {
    return this.http.put<InquiryDto>(`${this.BASE}/api/inquiries/${id}/status`, { status });
  }
}

