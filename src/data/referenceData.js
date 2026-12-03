/**
 * Static civic domain reference constants for JusticeHammer-BD.
 * No synthetic users, sample cases, or mock fallback records are included.
 */

export const DISTRICTS = [
  { name: 'Dhaka', code: 'DHK', division: 'Dhaka' },
  { name: 'Chattogram', code: 'CTG', division: 'Chattogram' },
  { name: 'Rajshahi', code: 'RAJ', division: 'Rajshahi' },
  { name: 'Khulna', code: 'KHL', division: 'Khulna' },
  { name: 'Sylhet', code: 'SYL', division: 'Sylhet' },
  { name: 'Barishal', code: 'BAR', division: 'Barishal' },
  { name: 'Rangpur', code: 'RNG', division: 'Rangpur' },
  { name: 'Mymensingh', code: 'MYM', division: 'Mymensingh' },
  { name: 'Cumilla', code: 'COM', division: 'Chattogram' },
  { name: 'Narayanganj', code: 'NAR', division: 'Dhaka' },
  { name: 'Gazipur', code: 'GAZ', division: 'Dhaka' },
  { name: 'Bogura', code: 'BOG', division: 'Rajshahi' }
];

export const CASE_STATUSES = [
  'Filed',
  'Assigned',
  'Under Review',
  'In Progress',
  'Hearing Scheduled',
  'Solved',
  'Closed'
];

export const CASE_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];

export const ACCEPTED_EVIDENCE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
export const ACCEPTED_EVIDENCE_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png'];
export const MAX_EVIDENCE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

