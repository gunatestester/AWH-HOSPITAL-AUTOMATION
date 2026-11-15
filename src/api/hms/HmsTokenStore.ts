/**
 * @file HmsTokenStore.ts
 * @description
 * Dynamic in-memory context store for HMS Core and Website-Form API automation.
 * Supports end-to-end dynamic parameter chaining across sequential tests:
 * Patient intake -> Doctor selection -> Slot availability -> Booking creation -> Rescheduling -> Status lifecycle -> Cancellation.
 * Ensures zero hardcoded IDs.
 */

export class HmsTokenStore {
  private static authToken: string | null = null;
  private static patientId: string | null = null;
  private static patientPhone: string | null = null;
  private static patientName: string | null = null;
  private static doctorId: string | null = null;
  private static doctorName: string | null = null;
  private static departmentId: string | null = null;
  private static packageId: string | null = null;
  private static consultationServiceId: string | null = null;
  private static slotDate: string | null = null;
  private static slotTime: string | null = null;
  private static rescheduledDate: string | null = null;
  private static rescheduledSlotTime: string | null = null;
  private static bookingId: string | null = null;
  private static queueId: string | null = null;
  private static otpCode: string | null = null;
  private static roleId: string | null = null;

  public static setAuthToken(token: string): void {
    this.authToken = token;
  }
  public static getAuthToken(): string | null {
    return this.authToken;
  }

  public static setPatientId(id: string): void {
    this.patientId = id;
  }
  public static getPatientId(): string | null {
    return this.patientId;
  }

  public static setPatientPhone(phone: string): void {
    this.patientPhone = phone;
  }
  public static getPatientPhone(): string | null {
    return this.patientPhone;
  }

  public static setPatientName(name: string): void {
    this.patientName = name;
  }
  public static getPatientName(): string | null {
    return this.patientName;
  }

  public static setDoctorId(id: string): void {
    this.doctorId = id;
  }
  public static getDoctorId(): string | null {
    return this.doctorId;
  }

  public static setDoctorName(name: string): void {
    this.doctorName = name;
  }
  public static getDoctorName(): string | null {
    return this.doctorName;
  }

  public static setDepartmentId(id: string): void {
    this.departmentId = id;
  }
  public static getDepartmentId(): string | null {
    return this.departmentId;
  }

  public static setPackageId(id: string): void {
    this.packageId = id;
  }
  public static getPackageId(): string | null {
    return this.packageId;
  }

  public static setConsultationServiceId(id: string): void {
    this.consultationServiceId = id;
  }
  public static getConsultationServiceId(): string | null {
    return this.consultationServiceId;
  }

  public static setSlotDate(date: string): void {
    this.slotDate = date;
  }
  public static getSlotDate(): string | null {
    return this.slotDate;
  }

  public static setSlotTime(time: string): void {
    this.slotTime = time;
  }
  public static getSlotTime(): string | null {
    return this.slotTime;
  }

  public static setRescheduledDate(date: string): void {
    this.rescheduledDate = date;
  }
  public static getRescheduledDate(): string | null {
    return this.rescheduledDate;
  }

  public static setRescheduledSlotTime(time: string): void {
    this.rescheduledSlotTime = time;
  }
  public static getRescheduledSlotTime(): string | null {
    return this.rescheduledSlotTime;
  }

  public static setBookingId(id: string): void {
    this.bookingId = id;
  }
  public static getBookingId(): string | null {
    return this.bookingId;
  }

  public static setQueueId(id: string): void {
    this.queueId = id;
  }
  public static getQueueId(): string | null {
    return this.queueId;
  }

  public static setOtpCode(code: string): void {
    this.otpCode = code;
  }
  public static getOtpCode(): string | null {
    return this.otpCode;
  }

  public static setRoleId(id: string): void {
    this.roleId = id;
  }
  public static getRoleId(): string | null {
    return this.roleId;
  }

  public static clear(): void {
    this.authToken = null;
    this.patientId = null;
    this.patientPhone = null;
    this.patientName = null;
    this.doctorId = null;
    this.doctorName = null;
    this.departmentId = null;
    this.packageId = null;
    this.consultationServiceId = null;
    this.slotDate = null;
    this.slotTime = null;
    this.rescheduledDate = null;
    this.rescheduledSlotTime = null;
    this.bookingId = null;
    this.queueId = null;
    this.otpCode = null;
    this.roleId = null;
  }
}

