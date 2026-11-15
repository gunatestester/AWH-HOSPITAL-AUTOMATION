/**
 * @file PatientSchemas.ts
 * @description
 * Runtime Zod validation schemas and TypeScript type declarations for HMS Core and Website-Form Patient endpoints.
 * Validates responses for Patient Intake, Profile, Search, Duplicate Check, Verification/OTP, and Consents.
 */

import { z } from 'zod';

export const PatientProfileSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  phone: z.string().optional(),
  phoneNumber: z.string().optional(),
  email: z.string().nullable().optional(),
  gender: z.string().nullable().optional(),
  age: z.union([z.number(), z.string()]).nullable().optional(),
  dateOfBirth: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  pincode: z.string().nullable().optional(),
  address: z.any().optional(),
  organizationId: z.string().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
}).passthrough();

export const PatientListResponseSchema = z.union([
  z.array(PatientProfileSchema),
  z.object({
    data: z.array(PatientProfileSchema).optional(),
    patients: z.array(PatientProfileSchema).optional(),
    total: z.number().optional(),
    page: z.number().optional(),
    limit: z.number().optional(),
  }).passthrough(),
]);

export const PatientDuplicateCheckResponseSchema = z.object({
  isDuplicate: z.boolean().optional(),
  exists: z.boolean().optional(),
  matches: z.array(PatientProfileSchema).optional(),
  patient: PatientProfileSchema.optional(),
  count: z.number().optional(),
}).passthrough();

export const OtpSendResponseSchema = z.object({
  success: z.boolean().optional(),
  message: z.string().optional(),
  otpSent: z.boolean().optional(),
  referenceId: z.string().optional(),
  expiresIn: z.number().optional(),
}).passthrough();

export const OtpVerifyResponseSchema = z.object({
  verified: z.boolean().optional(),
  success: z.boolean().optional(),
  message: z.string().optional(),
  token: z.string().optional(),
  patientId: z.string().optional(),
}).passthrough();

export const PatientConsentsSchema = z.object({
  patientId: z.string().optional(),
  termsAccepted: z.boolean().optional(),
  whatsappConsent: z.boolean().optional(),
  marketingConsent: z.boolean().optional(),
  dataSharingConsent: z.boolean().optional(),
  updatedAt: z.string().optional(),
}).passthrough();

export const PatientCommPrefsSchema = z.object({
  patientId: z.string().optional(),
  smsEnabled: z.boolean().optional(),
  whatsappEnabled: z.boolean().optional(),
  emailEnabled: z.boolean().optional(),
  preferredLanguage: z.string().optional(),
}).passthrough();

export type PatientProfile = z.infer<typeof PatientProfileSchema>;
export type PatientListResponse = z.infer<typeof PatientListResponseSchema>;
export type PatientDuplicateCheckResponse = z.infer<typeof PatientDuplicateCheckResponseSchema>;
export type OtpSendResponse = z.infer<typeof OtpSendResponseSchema>;
export type OtpVerifyResponse = z.infer<typeof OtpVerifyResponseSchema>;
export type PatientConsents = z.infer<typeof PatientConsentsSchema>;
export type PatientCommPrefs = z.infer<typeof PatientCommPrefsSchema>;

