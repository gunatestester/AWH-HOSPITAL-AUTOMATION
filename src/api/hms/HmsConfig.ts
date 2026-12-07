/**
 * @file HmsConfig.ts
 * @description
 * Configuration constants and default credentials for the HMS Core and Website-Form API test automation.
 */

import { getHmsConfig } from '../../utils/hmsTestData';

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

const hmsCfg = getHmsConfig();

export const HMS_CONFIG: HmsCredentials = {
  apiBaseUrl: hmsCfg.apiBaseUrl,
  adminEmail: hmsCfg.adminEmail,
  adminPassword: hmsCfg.adminPassword,
  targetPhone: hmsCfg.targetPhone,
  patientName: hmsCfg.patientName,
  patientCity: hmsCfg.patientCity,
  patientState: hmsCfg.patientState,
  patientPincode: hmsCfg.patientPincode,
  preferredDoctor: hmsCfg.consultingDoctor,
};

