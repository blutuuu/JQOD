/**
 * Security test suite specification verifying that all Dirty Dozen payloads
 * are rejected with PERMISSION_DENIED against firestore.rules.
 */
export const DIRTY_DOZEN_CASES = [
  'unauthenticated-write-site-public',
  'non-admin-write-site-public',
  'unverified-admin-email-spoof',
  'shadow-field-injection',
  'forged-client-timestamp',
  'oversized-events-array',
  'oversized-merch-array',
  'javascript-event-url',
  'base64-merch-image-blob',
  'oversized-doc-id-or-label',
  'self-assigned-admin-doc',
  'unauthorized-collection-list',
] as const;
