export const COUNTRIES = [
  { code: 'IN', name: 'India', dialCode: '+91', phoneHint: '+919876543210', licenceLabel: 'Medical Council Registration Number', licenceHint: 'e.g. NMC-123456 or State Council number', currency: 'INR', dateFormat: 'dd/MM/yyyy', defaultTimezone: 'Asia/Kolkata' },
  { code: 'US', name: 'United States', dialCode: '+1', phoneHint: '+14155550199', licenceLabel: 'State Medical License / NPI Number', licenceHint: 'e.g. 10-digit NPI or State License ID', currency: 'USD', dateFormat: 'MM/dd/yyyy', defaultTimezone: 'America/New_York' },
  { code: 'GB', name: 'United Kingdom', dialCode: '+44', phoneHint: '+447700900123', licenceLabel: 'GMC Reference Number', licenceHint: '7-digit GMC number (e.g. 1234567)', currency: 'GBP', dateFormat: 'dd/MM/yyyy', defaultTimezone: 'Europe/London' },
  { code: 'CA', name: 'Canada', dialCode: '+1', phoneHint: '+14165550199', licenceLabel: 'Provincial College License / MINC', licenceHint: 'e.g. CPSO-123456', currency: 'CAD', dateFormat: 'yyyy-MM-dd', defaultTimezone: 'America/Toronto' },
  { code: 'AU', name: 'Australia', dialCode: '+61', phoneHint: '+61412345678', licenceLabel: 'AHPRA Registration Number', licenceHint: 'e.g. MED0001234567', currency: 'AUD', dateFormat: 'dd/MM/yyyy', defaultTimezone: 'Australia/Sydney' },
  { code: 'SG', name: 'Singapore', dialCode: '+65', phoneHint: '+6591234567', licenceLabel: 'SMC Registration Number', licenceHint: 'e.g. M12345A', currency: 'SGD', dateFormat: 'dd/MM/yyyy', defaultTimezone: 'Asia/Singapore' },
  { code: 'AE', name: 'United Arab Emirates', dialCode: '+971', phoneHint: '+971501234567', licenceLabel: 'DHA / DOH / MOH License Number', licenceHint: 'e.g. DHA-P-00123456', currency: 'AED', dateFormat: 'dd/MM/yyyy', defaultTimezone: 'Asia/Dubai' },
  { code: 'DE', name: 'Germany', dialCode: '+49', phoneHint: '+4915112345678', licenceLabel: 'Approbation / Ärztekammer Number', licenceHint: 'e.g. State Chamber ID', currency: 'EUR', dateFormat: 'dd.MM.yyyy', defaultTimezone: 'Europe/Berlin' },
  { code: 'FR', name: 'France', dialCode: '+33', phoneHint: '+33612345678', licenceLabel: 'RPPS Number', licenceHint: '11-digit RPPS identifier', currency: 'EUR', dateFormat: 'dd/MM/yyyy', defaultTimezone: 'Europe/Paris' },
  { code: 'KE', name: 'Kenya', dialCode: '+254', phoneHint: '+254712345678', licenceLabel: 'KMPDC Registration Number', licenceHint: 'e.g. A12345', currency: 'KES', dateFormat: 'dd/MM/yyyy', defaultTimezone: 'Africa/Nairobi' },
  { code: 'OTHER', name: 'Other Country', dialCode: '+', phoneHint: '+447700900123', licenceLabel: 'Medical License / Registration Number', licenceHint: 'Official identifier issued by your medical authority', currency: 'USD', dateFormat: 'yyyy-MM-dd', defaultTimezone: 'UTC' },
];

export const getCountry = (code) => COUNTRIES.find((c) => c.code === code) || COUNTRIES[COUNTRIES.length - 1];

export const formatDateInUserTz = (value, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => {
  try {
    return new Intl.DateTimeFormat(undefined, opts).format(new Date(value));
  } catch {
    return String(value);
  }
};
