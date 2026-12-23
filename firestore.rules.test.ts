/**
 * Security Rules Verification Suite (Payload-First TDD)
 * Verifies the "Dirty Dozen" attack payloads against the Firestore rules schema invariants.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  targetPath: string;
  operation: 'create' | 'update' | 'list';
  payload: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED';
}

export const dirtyDozenPayloads: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on User Profile',
    targetPath: '/users/victim_uid',
    operation: 'create',
    payload: {
      ownerId: 'victim_uid',
      streakCount: 1,
      lastStudyDate: '2026-12-12',
      dailyGoalMinutes: 30,
      dailyGoalNodes: 1,
      theme: 'dark',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Owner Field Hijack on Branch',
    targetPath: '/users/u1/branches/b1',
    operation: 'create',
    payload: {
      ownerId: 'u2',
      name: 'SQL',
      color: 'cyan',
      order: 0,
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Unverified Email Bypass',
    targetPath: '/users/u1',
    operation: 'create',
    payload: {
      ownerId: 'u1',
      streakCount: 0,
      lastStudyDate: '',
      dailyGoalMinutes: 30,
      dailyGoalNodes: 1,
      theme: 'dark',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Field Injection on SkillNode',
    targetPath: '/users/u1/nodes/n1',
    operation: 'create',
    payload: {
      ownerId: 'u1',
      branchId: 'b1',
      name: 'Figma',
      order: 0,
      status: 'Pendiente',
      stars: 0,
      notes: '',
      completedAt: '',
      isAdmin: true,
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'ID Poisoning (Invalid Characters / Oversized ID)',
    targetPath: '/users/u1/branches/bad..id/hack',
    operation: 'create',
    payload: {
      ownerId: 'u1',
      name: 'Poison',
      color: 'amber',
      order: 1,
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Client-Forged Timestamp',
    targetPath: '/users/u1/branches/b2',
    operation: 'create',
    payload: {
      ownerId: 'u1',
      name: 'Product',
      color: 'emerald',
      order: 2,
      createdAt: '2020-01-01T00:00:00Z',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Orphaned Node Injection (Nonexistent branchId)',
    targetPath: '/users/u1/nodes/n_orphan',
    operation: 'create',
    payload: {
      ownerId: 'u1',
      branchId: 'missing_branch',
      name: 'Orphan Skill',
      order: 0,
      status: 'Pendiente',
      stars: 0,
      notes: '',
      completedAt: '',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Orphaned Resource Injection (Nonexistent nodeId)',
    targetPath: '/users/u1/resources/r_orphan',
    operation: 'create',
    payload: {
      ownerId: 'u1',
      nodeId: 'missing_node',
      title: 'Video',
      url: 'https://youtube.com/watch?v=123',
      kind: 'youtube',
      watched: false,
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'XSS / JavaScript URI in StudyResource',
    targetPath: '/users/u1/resources/r_xss',
    operation: 'create',
    payload: {
      ownerId: 'u1',
      nodeId: 'n1',
      title: 'XSS Link',
      url: 'javascript:alert(1)',
      kind: 'web',
      watched: false,
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Stars Range Overflow (stars = 999)',
    targetPath: '/users/u1/nodes/n1',
    operation: 'update',
    payload: {
      stars: 999,
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Immutable createdAt / ownerId Mutation',
    targetPath: '/users/u1/nodes/n1',
    operation: 'update',
    payload: {
      ownerId: 'other_user',
      status: 'Completado',
    },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Blanket List Scraping by Non-Owner',
    targetPath: '/users/victim/projects',
    operation: 'list',
    payload: {},
    expectedOutcome: 'PERMISSION_DENIED',
  },
];
