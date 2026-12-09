import type { ClientProfile, User } from '../types.ts';
import { isValidEmail, isValidPhoneNumber, sanitizeSafeUrl } from '../middleware/security.ts';

export interface ClientProfileCompletionStatus {
  completed: boolean;
  missingFields: string[];
}

export function getClientProfileMissingFields(
  user: Pick<User, 'fullName' | 'email'> | null | undefined,
  profile: Partial<ClientProfile> | null | undefined
): string[] {
  const missing: string[] = [];

  const fullName = (profile?.fullName || user?.fullName || '').trim();
  const avatarUrl = sanitizeSafeUrl(profile?.avatarUrl || '');
  const contactEmail = (profile?.contactEmail || '').trim();
  const phoneNumber = (profile?.phoneNumber || '').trim();
  const country = (profile?.country || '').trim();
  const about = (profile?.about || '').trim();
  const hiringRequirements = (profile?.hiringRequirements || '').trim();

  if (fullName.length < 2) missing.push('Full Name');
  if (!avatarUrl) missing.push('Profile Picture');
  if (!isValidEmail(contactEmail)) missing.push('Contact Email');
  if (!isValidPhoneNumber(phoneNumber)) missing.push('Phone Number');
  if (country.length < 2) missing.push('Country');
  if (about.length < 20) missing.push('Project/Business Description');
  if (hiringRequirements.length < 10) missing.push('Hiring Requirements or Area of Interest');

  return missing;
}

export function getClientProfileCompletion(
  user: Pick<User, 'fullName' | 'email'> | null | undefined,
  profile: Partial<ClientProfile> | null | undefined
): ClientProfileCompletionStatus {
  const missingFields = getClientProfileMissingFields(user, profile);
  return {
    completed: missingFields.length === 0,
    missingFields,
  };
}

export function serializeClientProfile(
  profile: ClientProfile | null | undefined,
  user: Pick<User, 'fullName' | 'email'> | null | undefined
) {
  if (!profile) return null;
  const fullName = (profile.fullName || user?.fullName || '').trim();
  const contactEmail = (profile.contactEmail || user?.email || '').trim();
  const normalized: ClientProfile = {
    ...profile,
    fullName,
    avatarUrl: profile.avatarUrl || '',
    companyName: profile.companyName || '',
    contactEmail,
    phoneNumber: profile.phoneNumber || '',
    country: profile.country || '',
    industry: profile.industry || '',
    location: profile.location || profile.country || '',
    about: profile.about || '',
    hiringRequirements: profile.hiringRequirements || '',
    verifiedPaymentSandbox: Boolean(profile.verifiedPaymentSandbox),
    profileCompleted: false,
  };
  const { completed, missingFields } = getClientProfileCompletion(user, normalized);
  normalized.profileCompleted = completed;
  return {
    ...normalized,
    missingFields,
  };
}
