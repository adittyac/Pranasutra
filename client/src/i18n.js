import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  en: {
    translation: {
      brand: 'Prāṇasūtra',
      apply: {
        title: 'Apply as a Doctor',
        subtitle: 'Submit your credentials for administrator verification. No doctor account is created until your application is approved.',
        fullName: 'Full name',
        email: 'Email address',
        phone: 'Phone number',
        country: 'Country',
        city: 'City',
        specialty: 'Medical specialty',
        council: 'Registering council / authority',
        yearsExperience: 'Years of experience',
        clinicName: 'Clinic or hospital name',
        degreeDoc: 'Degree certificate (PDF, JPG, or PNG, max 5 MB)',
        licenceDoc: 'Medical licence copy (PDF, JPG, or PNG, max 5 MB)',
        privacyTitle: 'Privacy Notice & Data Consent',
        privacyBody: 'Your personal details and verification documents are encrypted at rest and stored outside the public web root. Only authorized Prāṇasūtra administrators can view them for credential verification. Rejected applications’ uploaded documents are automatically deleted after 90 days. You may request a data export or deletion at any time below.',
        consentLabel: 'I have read the privacy notice and explicitly consent to Prāṇasūtra processing my application and encrypted verification documents.',
        submit: 'Submit Application',
        submitting: 'Submitting…',
        successTitle: 'Application Submitted',
        successBody: 'Thank you. Our administrators will verify your credentials and email you once a decision is made.',
      },
      nearby: {
        findNearMe: 'Find camps near me',
        locating: 'Locating…',
        declined: 'Location access was declined or unavailable. You can still search by city or country below.',
        distanceAway: '{{km}} km away',
        viewMap: 'Open in map',
      },
    },
  },
};

i18n.use(initReactI18next).init({
  resources,
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;
