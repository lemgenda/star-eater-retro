/** The roles of accounts, without a schema, so every contract can use them. */
export const ROLES = ['player', 'tester', 'moderator', 'admin'] as const;
export type Role = (typeof ROLES)[number];

/** Staff act on other accounts and need the second factor; a beta tester is a player. */
export const isStaffRole = (role: Role): role is 'moderator' | 'admin' => role === 'moderator' || role === 'admin';
