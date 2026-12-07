/**
 * @file HmsClient.ts
 * @description
 * Complete typed API client for Website-Form and HMS Core service.
 * Wraps all 45 cataloged endpoints from api_inventory.json and HmsEndpoints.ts,
 * providing structured methods with automatic auth token injection, dynamic parameterization,
 * and seamless integration with ApiClient.
 */

import { APIResponse } from '@playwright/test';
import { ApiClient, ApiRequestOptions } from '../core/ApiClient';
import { HMS } from '../endpoints/HmsEndpoints';
import { HmsTokenStore } from './HmsTokenStore';

export class HmsClient {
  constructor(private client: ApiClient, private baseUrl?: string) {}

  private resolveUrl(path: string): string {
    if (path.startsWith('http://') || path.startsWith('https://')) {
      return path;
    }
    const base = this.baseUrl ? this.baseUrl : '';
    if (!base) return path;
    return `${base.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
  }

  private buildOptions(options: ApiRequestOptions = {}, requireAuth: boolean = false): ApiRequestOptions {
    const opts: ApiRequestOptions = { ...options };
    const token = options.token ? options.token : HmsTokenStore.getAuthToken();
    if (token) {
      opts.token = token;
    } else if (requireAuth) {
      opts.useAuth = true;
    }
    return opts;
  }

  // ── Health & Readiness ──────────────────────────────────────────────
  public async getHealth(): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.HEALTH));
  }

  public async getReadiness(): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.READINESS));
  }

  // ── Auth ────────────────────────────────────────────────────────────
  public async login(credentials: { email?: string; password?: string }): Promise<APIResponse> {
    return this.client.post(this.resolveUrl(HMS.AUTH_LOGIN), {
      data: credentials,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  public async getAuthState(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.AUTH_STATE), this.buildOptions(options, true));
  }

  public async provisionUser(data: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.post(this.resolveUrl(HMS.AUTH_PROVISION), {
      ...this.buildOptions(options, true),
      data,
    });
  }

  public async forgotPassword(email: string): Promise<APIResponse> {
    return this.client.post(this.resolveUrl(HMS.AUTH_FORGOT_PASSWORD), {
      data: { email },
      headers: { 'Content-Type': 'application/json' },
    });
  }

  public async resetPassword(data: { token?: string; newPassword?: string }): Promise<APIResponse> {
    return this.client.post(this.resolveUrl(HMS.AUTH_RESET_PASSWORD), {
      data,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // ── Departments ─────────────────────────────────────────────────────
  public async listDepartments(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.DEPARTMENTS), this.buildOptions(options));
  }

  public async getDepartmentById(id: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.DEPARTMENT_BY_ID(id)), this.buildOptions(options));
  }

  // ── Doctors & Leave & Schedules ─────────────────────────────────────
  public async listDoctors(params?: { departmentId?: string; specialty?: string }, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.DOCTORS), {
      ...this.buildOptions(options),
      params,
    });
  }

  public async getDoctorById(id: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.DOCTOR_BY_ID(id)), this.buildOptions(options));
  }

  public async getDoctorLeave(doctorId: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.DOCTOR_LEAVE(doctorId)), this.buildOptions(options, true));
  }

  public async getMyDoctorSchedule(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.DOCTOR_MY_SCHEDULE), this.buildOptions(options, true));
  }

  // ── Consultation Services & Packages ────────────────────────────────
  public async listConsultationServices(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.CONSULTATION_SERVICES), this.buildOptions(options));
  }

  public async getConsultationServiceById(id: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.CONSULTATION_SERVICE_BY_ID(id)), this.buildOptions(options));
  }

  public async listPackages(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.PACKAGES), this.buildOptions(options));
  }

  public async getPackageById(id: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.PACKAGE_BY_ID(id)), this.buildOptions(options));
  }

  // ── Availability ────────────────────────────────────────────────────
  public async getPublicAvailabilitySlots(params?: { doctorId?: string; date?: string; departmentId?: string }, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.PUBLIC_AVAILABILITY_SLOTS), {
      ...this.buildOptions(options),
      params,
    });
  }

  public async getAvailabilitySlots(params?: { doctorId?: string; date?: string }, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.AVAILABILITY_SLOTS), {
      ...this.buildOptions(options, true),
      params,
    });
  }

  public async getNextSlot(params?: { doctorId?: string; departmentId?: string }, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.AVAILABILITY_NEXT_SLOT), {
      ...this.buildOptions(options),
      params,
    });
  }

  public async getAvailabilitySchedules(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.AVAILABILITY_SCHEDULES), this.buildOptions(options, true));
  }

  public async getAvailabilityScheduleById(id: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.AVAILABILITY_SCHEDULE_BY_ID(id)), this.buildOptions(options, true));
  }

  public async getAvailabilityOverrides(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.AVAILABILITY_OVERRIDES), this.buildOptions(options, true));
  }

  // ── Patients ────────────────────────────────────────────────────────
  public async createPatient(data: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.post(this.resolveUrl(HMS.PATIENTS), {
      ...this.buildOptions(options),
      data,
    });
  }

  public async listPatients(params?: { page?: number; limit?: number; search?: string }, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.PATIENTS), {
      ...this.buildOptions(options, true),
      params,
    });
  }

  public async getPatientById(id: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.PATIENT_BY_ID(id)), this.buildOptions(options, true));
  }

  public async searchPatients(query: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.PATIENT_SEARCH), {
      ...this.buildOptions(options, true),
      params: { q: query },
    });
  }

  public async checkDuplicatePatient(data: { phone?: string; email?: string; name?: string }, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.PATIENT_CHECK_DUPLICATES), {
      ...this.buildOptions(options, true),
      params: {
        phone: data.phone ? data.phone : '',
        email: data.email ? data.email : '',
      },
    });
  }

  public async getPatientUpcomingAppointments(patientId: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.PATIENT_UPCOMING_APPTS(patientId)), this.buildOptions(options, true));
  }

  public async getPatientAppointmentHistory(patientId: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.PATIENT_APPT_HISTORY(patientId)), this.buildOptions(options, true));
  }

  public async sendPatientVerificationOtp(patientId: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.post(this.resolveUrl(HMS.PATIENT_VERIFY_SEND(patientId)), this.buildOptions(options));
  }

  public async confirmPatientVerificationOtp(patientId: string, otp: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.post(this.resolveUrl(HMS.PATIENT_VERIFY_CONFIRM(patientId)), {
      ...this.buildOptions(options),
      data: { otp },
    });
  }

  public async sendOtp(data: { to?: string; phone?: string; purpose?: string }, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.post(this.resolveUrl(HMS.OTP_SEND), {
      ...this.buildOptions(options),
      data,
    });
  }

  public async verifyOtp(data: { to?: string; phone?: string; otp?: string }, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.post(this.resolveUrl(HMS.OTP_VERIFY), {
      ...this.buildOptions(options),
      data,
    });
  }

  public async getPatientConsents(patientId: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.PATIENT_CONSENTS(patientId)), this.buildOptions(options, true));
  }

  public async updatePatientConsents(patientId: string, consents: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.post(this.resolveUrl(HMS.PATIENT_CONSENTS(patientId)), {
      ...this.buildOptions(options, true),
      data: consents,
    });
  }

  public async getPatientCommunicationPreferences(patientId: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.PATIENT_COMM_PREFS(patientId)), this.buildOptions(options, true));
  }

  public async updatePatientCommunicationPreferences(patientId: string, prefs: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.patch(this.resolveUrl(HMS.PATIENT_COMM_PREFS(patientId)), {
      ...this.buildOptions(options, true),
      data: prefs,
    });
  }

  // ── Bookings ────────────────────────────────────────────────────────
  public async createBooking(data: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.post(this.resolveUrl(HMS.BOOKINGS), {
      ...this.buildOptions(options),
      data,
    });
  }

  public async listBookings(params?: { date?: string; doctorId?: string; status?: string; page?: number; limit?: number }, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.BOOKINGS), {
      ...this.buildOptions(options, true),
      params,
    });
  }

  public async getBookingById(id: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.BOOKING_BY_ID(id)), this.buildOptions(options, true));
  }

  public async getBookingSource(id: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.BOOKING_SOURCE(id)), this.buildOptions(options, true));
  }

  public async updateBookingHandover(id: string, _data?: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.BOOKING_HANDOVER(id)), this.buildOptions(options, true));
  }

  public async getBookingHandoverStatus(id: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.BOOKING_HANDOVER(id)), this.buildOptions(options, true));
  }

  public async rescheduleBooking(id: string, data: { appointmentDate?: string; date?: string; slotTime?: string; reason?: string }, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.patch(this.resolveUrl(HMS.BOOKING_RESCHEDULE(id)), {
      ...this.buildOptions(options, true),
      data,
    });
  }

  public async checkInBooking(id: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.patch(this.resolveUrl(HMS.BOOKING_CHECKIN(id)), this.buildOptions(options, true));
  }

  public async completeBooking(id: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.patch(this.resolveUrl(HMS.BOOKING_COMPLETE(id)), this.buildOptions(options, true));
  }

  public async attendedBooking(id: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.patch(this.resolveUrl(HMS.BOOKING_ATTENDED(id)), this.buildOptions(options, true));
  }

  public async noShowBooking(id: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.patch(this.resolveUrl(HMS.BOOKING_NOSHOW(id)), this.buildOptions(options, true));
  }

  public async cancelBooking(id: string, reason: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.delete(this.resolveUrl(HMS.BOOKING_BY_ID(id)), {
      ...this.buildOptions(options, true),
      data: { reason },
    });
  }

  // ── Queue & Walk-In & Calendar ──────────────────────────────────────
  public async listQueue(params?: { doctorId?: string; date?: string }, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.QUEUE), {
      ...this.buildOptions(options, true),
      params,
    });
  }

  public async nextQueue(params?: { date?: string; doctorId?: string }, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.QUEUE_NEXT), {
      ...this.buildOptions(options, true),
      params,
    });
  }

  public async callQueue(id: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.patch(this.resolveUrl(HMS.QUEUE_CALL(id)), this.buildOptions(options, true));
  }

  public async skipQueue(id: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.patch(this.resolveUrl(HMS.QUEUE_SKIP(id)), this.buildOptions(options, true));
  }

  public async doneQueue(id: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.patch(this.resolveUrl(HMS.QUEUE_DONE(id)), this.buildOptions(options, true));
  }

  public async createWalkIn(data: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.post(this.resolveUrl(HMS.WALK_IN), {
      ...this.buildOptions(options, true),
      data,
    });
  }

  public async getReceptionCalendar(params?: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.RECEPTION_CALENDAR), {
      ...this.buildOptions(options, true),
      params,
    });
  }

  public async getCalendar(params?: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.CALENDAR), {
      ...this.buildOptions(options, true),
      params,
    });
  }

  // ── Organization, Roles, Audit & Reports ────────────────────────────
  public async listOrganizations(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.ORGANIZATIONS), this.buildOptions(options, true));
  }

  public async getOrganizationMe(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.ORG_ME), this.buildOptions(options, true));
  }

  public async getOrganizationMemberById(userRoleId: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.ORG_MEMBER(userRoleId)), this.buildOptions(options, true));
  }

  public async listRoles(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.ROLES), this.buildOptions(options, true));
  }

  public async getRoleById(id: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.ROLE_BY_ID(id)), this.buildOptions(options, true));
  }

  public async listPermissions(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.PERMISSIONS), this.buildOptions(options, true));
  }

  public async getRolePermissions(roleId: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.ROLE_PERMISSIONS(roleId)), this.buildOptions(options, true));
  }

  public async getUserPermissions(userId: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.USER_PERMISSIONS(userId)), this.buildOptions(options, true));
  }

  public async listOrganizationsMembers(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.ORG_MEMBERS), this.buildOptions(options, true));
  }

  public async listNotificationChannels(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.NOTIFICATION_CHANNELS), this.buildOptions(options, true));
  }

  public async getNotificationChannel(channel: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.NOTIFICATION_CHANNEL(channel)), this.buildOptions(options, true));
  }

  public async listNotificationRules(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.NOTIFICATION_RULES), this.buildOptions(options, true));
  }

  public async getNotificationRule(eventType: string, channel: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.NOTIFICATION_RULE(eventType, channel)), this.buildOptions(options, true));
  }

  public async listSchedulers(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.SCHEDULERS), this.buildOptions(options, true));
  }

  public async getSchedulerById(id: string, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.SCHEDULER_BY_ID(id)), this.buildOptions(options, true));
  }

  public async getAuditLogs(params?: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.AUDIT), {
      ...this.buildOptions(options, true),
      params,
    });
  }

  public async getStatsUtilization(options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.STATS_UTILIZATION), this.buildOptions(options, true));
  }

  public async getDailyReport(params?: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.REPORTS_DAILY), {
      ...this.buildOptions(options, true),
      params,
    });
  }

  public async getDoctorsReport(params?: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.REPORTS_DOCTORS), {
      ...this.buildOptions(options, true),
      params,
    });
  }

  public async getChannelsReport(params?: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.REPORTS_CHANNELS), {
      ...this.buildOptions(options, true),
      params,
    });
  }

  public async getNoShowsReport(params?: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.REPORTS_NO_SHOWS), {
      ...this.buildOptions(options, true),
      params,
    });
  }

  public async getWaitTimeReport(params?: any, options?: ApiRequestOptions): Promise<APIResponse> {
    return this.client.get(this.resolveUrl(HMS.REPORTS_WAIT_TIME), {
      ...this.buildOptions(options, true),
      params,
    });
  }
}

