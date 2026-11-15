/**
 * @file HmsConfig.ts
 * @description
 * Configuration constants and default credentials for the HMS Core and Website-Form API test automation.
 */

export interface HmsCredentials {
  apiBaseUrl: string;
  adminEmail: string;
  adminPassword: string;
  targetPhone: string;
  patientName: string;
  patientCity: string;
  patientState: string;
  patientPincode: string;
  preferredDoctor: string;
}

export const HMS_CONFIG: HmsCredentials = {
  apiBaseUrl: process.env.API_BASE_URL || 'http://13.205.179.0:3000',
  adminEmail: process.env.API_EMAIL || 'ananta.sai@tekisho.ai',
  adminPassword: process.env.API_PASSWORD || 'Admin@1234',
  targetPhone: process.env.PATIENT_PHONE || '+919390406658',
  patientName: process.env.PATIENT_NAME || 'Gunasekher',
  patientCity: process.env.PATIENT_CITY || 'Vijayawada',
  patientState: process.env.PATIENT_STATE || 'Andhra Pradesh',
  patientPincode: process.env.PATIENT_PINCODE || '500001',
  preferredDoctor: process.env.PREFERRED_DOCTOR || 'Dr.KVNN.Santhosh Murthy',
};

