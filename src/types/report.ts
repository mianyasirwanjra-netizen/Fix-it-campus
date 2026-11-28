export const LOCATIONS = [
  'Library',
  'Cafeteria',
  'Hostel',
  'Academic Block',
  'Washrooms',
  'Parking',
  'Other',
] as const;

export const CATEGORIES = [
  'Electrical',
  'Plumbing',
  'Cleanliness',
  'Furniture',
  'Safety',
  'Other',
] as const;

export const URGENCIES = ['Low', 'Medium', 'High'] as const;

export const STATUSES = ['Reported', 'In Progress', 'Fixed'] as const;

export type CampusLocation = (typeof LOCATIONS)[number];
export type ReportCategory = (typeof CATEGORIES)[number];
export type ReportUrgency = (typeof URGENCIES)[number];
export type ReportStatus = (typeof STATUSES)[number];

export interface CampusReport {
  id: string;
  photoDataUrl: string | null;
  location: CampusLocation;
  description: string;
  category: ReportCategory;
  urgency: ReportUrgency;
  status: ReportStatus;
  createdAt: string; // ISO string
}

export const DESCRIPTION_MIN_LENGTH = 5;
export const DESCRIPTION_MAX_LENGTH = 500;
export const MAX_PHOTO_DATA_URL_LENGTH = 450_000;
