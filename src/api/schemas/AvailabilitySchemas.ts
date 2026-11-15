/**
 * @file AvailabilitySchemas.ts
 * @description
 * Runtime Zod validation schemas and TypeScript type declarations for HMS Core and Website-Form Availability endpoints.
 * Validates responses for Public Availability Slots, Next Available Slot, Schedules, and Overrides.
 */

import { z } from 'zod';

export const TimeSlotItemSchema = z.object({
  time: z.string().optional(),
  slotTime: z.string().optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  available: z.boolean().optional(),
  isAvailable: z.boolean().optional(),
  status: z.string().optional(),
  doctorId: z.string().optional(),
  date: z.string().optional(),
}).passthrough();

export const AvailabilitySlotsResponseSchema = z.union([
  z.array(z.union([z.string(), TimeSlotItemSchema])),
  z.object({
    date: z.string().optional(),
    doctorId: z.string().optional(),
    slots: z.array(z.union([z.string(), TimeSlotItemSchema])).optional(),
    availableSlots: z.array(z.union([z.string(), TimeSlotItemSchema])).optional(),
    totalAvailable: z.number().optional(),
  }).passthrough(),
]);

export const NextSlotResponseSchema = z.object({
  doctorId: z.string().optional(),
  date: z.string().optional(),
  time: z.string().optional(),
  slot: z.union([z.string(), TimeSlotItemSchema]).optional(),
  available: z.boolean().optional(),
}).passthrough();

export const DoctorScheduleSchema = z.object({
  id: z.string().optional(),
  doctorId: z.string().optional(),
  dayOfWeek: z.union([z.string(), z.number()]).optional(),
  startTime: z.string().optional(),
  endTime: z.string().optional(),
  slotDurationMinutes: z.number().optional(),
  isActive: z.boolean().optional(),
}).passthrough();

export type TimeSlotItem = z.infer<typeof TimeSlotItemSchema>;
export type AvailabilitySlotsResponse = z.infer<typeof AvailabilitySlotsResponseSchema>;
export type NextSlotResponse = z.infer<typeof NextSlotResponseSchema>;
export type DoctorSchedule = z.infer<typeof DoctorScheduleSchema>;

