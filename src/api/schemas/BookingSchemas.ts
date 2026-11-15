/**
 * @file BookingSchemas.ts
 * @description
 * Runtime Zod validation schemas and TypeScript type declarations for HMS Core and Website-Form Booking endpoints.
 * Validates responses for Booking Creation, Details, Reschedule, Check-in, Complete, Attended, No-show, Queue, and Walk-in.
 */

import { z } from 'zod';

export const BookingDetailsSchema = z.object({
  id: z.string().optional(),
  bookingId: z.string().optional(),
  appointmentId: z.string().optional(),
  patientId: z.string().optional(),
  patientName: z.string().optional(),
  doctorId: z.string().optional(),
  doctorName: z.string().optional(),
  departmentId: z.string().optional(),
  departmentName: z.string().optional(),
  appointmentDate: z.string().optional(),
  date: z.string().optional(),
  slotTime: z.string().optional(),
  timeSlot: z.string().optional(),
  status: z.string().optional(),
  source: z.string().optional(),
  packageId: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
}).passthrough();

export const BookingListResponseSchema = z.union([
  z.array(BookingDetailsSchema),
  z.object({
    data: z.array(BookingDetailsSchema).optional(),
    bookings: z.array(BookingDetailsSchema).optional(),
    total: z.number().optional(),
    page: z.number().optional(),
    limit: z.number().optional(),
  }).passthrough(),
]);

export const BookingActionResponseSchema = z.object({
  success: z.boolean().optional(),
  message: z.string().optional(),
  booking: BookingDetailsSchema.optional(),
  status: z.string().optional(),
}).passthrough();

export const QueueItemSchema = z.object({
  id: z.string().optional(),
  queueNumber: z.union([z.number(), z.string()]).optional(),
  tokenNumber: z.union([z.number(), z.string()]).optional(),
  patientId: z.string().optional(),
  patientName: z.string().optional(),
  doctorId: z.string().optional(),
  status: z.string().optional(),
  estimatedWaitMinutes: z.number().optional(),
  createdAt: z.string().optional(),
}).passthrough();

export const QueueListResponseSchema = z.union([
  z.array(QueueItemSchema),
  z.object({
    queue: z.array(QueueItemSchema).optional(),
    items: z.array(QueueItemSchema).optional(),
    total: z.number().optional(),
  }).passthrough(),
]);

export const WalkInResponseSchema = z.object({
  success: z.boolean().optional(),
  booking: BookingDetailsSchema.optional(),
  queueItem: QueueItemSchema.optional(),
  tokenNumber: z.union([z.number(), z.string()]).optional(),
}).passthrough();

export type BookingDetails = z.infer<typeof BookingDetailsSchema>;
export type BookingListResponse = z.infer<typeof BookingListResponseSchema>;
export type BookingActionResponse = z.infer<typeof BookingActionResponseSchema>;
export type QueueItem = z.infer<typeof QueueItemSchema>;
export type QueueListResponse = z.infer<typeof QueueListResponseSchema>;
export type WalkInResponse = z.infer<typeof WalkInResponseSchema>;

