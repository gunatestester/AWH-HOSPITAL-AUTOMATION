/**
 * @file PackageSchemas.ts
 * @description
 * Runtime Zod validation schemas and TypeScript type declarations for HMS Core Packages, Consultation Services,
 * Doctors, and Departments.
 */

import { z } from 'zod';

export const CarePackageSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
  title: z.string().optional(),
  description: z.string().nullable().optional(),
  price: z.union([z.number(), z.string()]).optional(),
  durationDays: z.number().optional(),
  servicesIncluded: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
  organizationId: z.string().optional(),
}).passthrough();

export const PackageListResponseSchema = z.union([
  z.array(CarePackageSchema),
  z.object({
    packages: z.array(CarePackageSchema).optional(),
    data: z.array(CarePackageSchema).optional(),
    total: z.number().optional(),
  }).passthrough(),
]);

export const ConsultationServiceSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
  specialty: z.string().optional(),
  fee: z.union([z.number(), z.string()]).optional(),
  departmentId: z.string().optional(),
  isActive: z.boolean().optional(),
}).passthrough();

export const DoctorProfileSchema = z.object({
  id: z.string().optional(),
  doctorId: z.string().optional(),
  name: z.string().optional(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  specialty: z.string().optional(),
  departmentId: z.string().optional(),
  departmentName: z.string().optional(),
  qualification: z.string().optional(),
  experienceYears: z.number().optional(),
  isActive: z.boolean().optional(),
}).passthrough();

export const DoctorListResponseSchema = z.union([
  z.array(DoctorProfileSchema),
  z.object({
    doctors: z.array(DoctorProfileSchema).optional(),
    data: z.array(DoctorProfileSchema).optional(),
    total: z.number().optional(),
  }).passthrough(),
]);

export const DepartmentSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
  code: z.string().optional(),
  description: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
}).passthrough();

export const DepartmentListResponseSchema = z.union([
  z.array(DepartmentSchema),
  z.object({
    departments: z.array(DepartmentSchema).optional(),
    data: z.array(DepartmentSchema).optional(),
    total: z.number().optional(),
  }).passthrough(),
]);

export type CarePackage = z.infer<typeof CarePackageSchema>;
export type PackageListResponse = z.infer<typeof PackageListResponseSchema>;
export type ConsultationService = z.infer<typeof ConsultationServiceSchema>;
export type DoctorProfile = z.infer<typeof DoctorProfileSchema>;
export type DoctorListResponse = z.infer<typeof DoctorListResponseSchema>;
export type Department = z.infer<typeof DepartmentSchema>;
export type DepartmentListResponse = z.infer<typeof DepartmentListResponseSchema>;

