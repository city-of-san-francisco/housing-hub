/**
 * In-memory store for collective issues
 * In production, this would be replaced with database queries
 */

import type {
  Issue,
  Complaint,
  CollectiveIssue,
  CollectiveContribution,
  CollectiveIssueActivity,
  Participant,
  UserCollectivePreferences,
  Category,
  IssueStatus,
  ContributionType,
  LocationScope,
  CollectiveStats,
} from '@/lib/types';

// In-memory stores
const issues = new Map<string, Issue>();
const complaints = new Map<string, Complaint>();
const collectiveIssues = new Map<string, CollectiveIssue>();
const contributions = new Map<string, CollectiveContribution>();
const activities = new Map<string, CollectiveIssueActivity>();
const participants = new Map<string, Map<string, Participant>>(); // collectiveIssueId -> userId -> Participant
const preferences = new Map<string, Map<string, UserCollectivePreferences>>(); // collectiveIssueId -> userId -> Preferences

// ID generators
let issueIdCounter = 1;
let complaintIdCounter = 1;
let collectiveIssueIdCounter = 1;
let contributionIdCounter = 1;
let activityIdCounter = 1;

function generateId(prefix: string, counter: number): string {
  return `${prefix}_${Date.now()}_${counter}`;
}

// Seed some demo data
function seedDemoData() {
  if (issues.size > 0) return; // Already seeded

  // Create a demo issue
  const demoIssue: Issue = {
    id: 'issue_demo_1',
    title: 'Rent Increases Above Legal Limit in Mission District',
    summary: 'Multiple tenants reporting landlords attempting to raise rents beyond the allowable annual increase under SF rent control ordinance.',
    category: 'housing_buildings',
    locationScope: 'district',
    location: 'Mission District',
    status: 'active',
    createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days ago
    updatedAt: new Date(),
  };
  issues.set(demoIssue.id, demoIssue);

  // Create collective issue
  const demoCollective: CollectiveIssue = {
    id: 'collective_demo_1',
    issueId: demoIssue.id,
    issue: demoIssue,
    aggregatedSummary: `**Issue Summary**

Multiple tenants in the Mission District are experiencing illegal rent increases. Reports indicate landlords are attempting to raise rents by 10-15%, far exceeding the 2024 allowable increase of 3.6% under San Francisco's rent control ordinance.

**Key Findings:**
- 23 affected tenants have joined this collective
- Buildings span from 16th Street to 24th Street corridors
- Several buildings share the same property management company

**Potential Violations:**
- SF Rent Ordinance Section 37.3 (rent increase limits)
- California Civil Code Section 1946.2 (just cause eviction protections)

This is a living document updated as more information is gathered.`,
    participantCount: 23,
    complaintCount: 18,
    lastUpdated: new Date(),
    lastActivity: new Date(),
    momentum: 'rising',
    verified: true,
  };
  collectiveIssues.set(demoCollective.id, demoCollective);

  // Add some demo contributions
  const demoContributions: Omit<CollectiveContribution, 'id'>[] = [
    {
      collectiveIssueId: demoCollective.id,
      userId: 'user_1',
      content: 'My landlord sent a notice claiming 12% increase citing "market adjustment". This is clearly above the legal limit.',
      type: 'fact',
      createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      isAnonymous: true,
    },
    {
      collectiveIssueId: demoCollective.id,
      userId: 'user_2',
      content: 'I have been in my apartment for 8 years. Last month received same letter with 12% increase. Same property management company - Apex Property Group.',
      type: 'evidence',
      createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      isAnonymous: false,
    },
    {
      collectiveIssueId: demoCollective.id,
      userId: 'user_3',
      content: 'We should organize a meeting with the SF Rent Board to file collective complaints. They have drop-in hours on Tuesdays.',
      type: 'proposal',
      createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      isAnonymous: true,
    },
  ];

  demoContributions.forEach((c, i) => {
    const id = `contrib_demo_${i + 1}`;
    contributions.set(id, { ...c, id } as CollectiveContribution);
  });

  // Add demo activities
  const demoActivities: Omit<CollectiveIssueActivity, 'id'>[] = [
    {
      collectiveIssueId: demoCollective.id,
      type: 'join',
      description: '5 new participants joined',
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
    },
    {
      collectiveIssueId: demoCollective.id,
      type: 'contribution',
      description: 'New evidence submitted',
      timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000),
    },
    {
      collectiveIssueId: demoCollective.id,
      type: 'update',
      description: 'Issue summary updated',
      timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000),
    },
  ];

  demoActivities.forEach((a, i) => {
    const id = `activity_demo_${i + 1}`;
    activities.set(id, { ...a, id } as CollectiveIssueActivity);
  });

  // Create another trending issue
  const transitIssue: Issue = {
    id: 'issue_demo_2',
    title: 'Muni Service Cuts on N-Judah Line',
    summary: 'Reduced service frequency causing overcrowding and delays during peak hours.',
    category: 'transportation',
    locationScope: 'city',
    location: 'N-Judah Line',
    status: 'active',
    createdAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
    updatedAt: new Date(),
  };
  issues.set(transitIssue.id, transitIssue);

  const transitCollective: CollectiveIssue = {
    id: 'collective_demo_2',
    issueId: transitIssue.id,
    issue: transitIssue,
    aggregatedSummary: 'Commuters report significant service reductions on the N-Judah line, leading to overcrowded trains and unpredictable wait times.',
    participantCount: 45,
    complaintCount: 32,
    lastUpdated: new Date(),
    lastActivity: new Date(),
    momentum: 'stable',
    verified: false,
  };
  collectiveIssues.set(transitCollective.id, transitCollective);
}

// Initialize with demo data
seedDemoData();

// ============================================
// Query Functions
// ============================================

export function getIssue(id: string): Issue | undefined {
  return issues.get(id);
}

export function getIssuesByCategory(category: Category, limit = 10): Issue[] {
  return Array.from(issues.values())
    .filter((i) => i.category === category)
    .slice(0, limit);
}

export function getCollectiveIssue(id: string): CollectiveIssue | undefined {
  return collectiveIssues.get(id);
}

export function getCollectiveIssueByIssueId(issueId: string): CollectiveIssue | undefined {
  return Array.from(collectiveIssues.values()).find((c) => c.issueId === issueId);
}

export function getCollectiveIssues(
  category?: Category,
  status?: IssueStatus,
  limit = 10,
  offset = 0
): CollectiveIssue[] {
  let results = Array.from(collectiveIssues.values());

  if (category) {
    results = results.filter((c) => c.issue.category === category);
  }
  if (status) {
    results = results.filter((c) => c.issue.status === status);
  }

  return results.slice(offset, offset + limit);
}

export function getContributions(
  collectiveIssueId: string,
  limit = 20,
  offset = 0
): CollectiveContribution[] {
  return Array.from(contributions.values())
    .filter((c) => c.collectiveIssueId === collectiveIssueId)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .slice(offset, offset + limit);
}

export function getUserContributions(
  collectiveIssueId: string,
  userId: string
): CollectiveContribution[] {
  return Array.from(contributions.values()).filter(
    (c) => c.collectiveIssueId === collectiveIssueId && c.userId === userId
  );
}

export function getParticipants(collectiveIssueId: string, limit = 50): Participant[] {
  const issueParticipants = participants.get(collectiveIssueId);
  if (!issueParticipants) return [];
  return Array.from(issueParticipants.values()).slice(0, limit);
}

export function getActivity(collectiveIssueId: string, limit = 20): CollectiveIssueActivity[] {
  return Array.from(activities.values())
    .filter((a) => a.collectiveIssueId === collectiveIssueId)
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
    .slice(0, limit);
}

export function getPreferences(
  collectiveIssueId: string,
  userId: string
): UserCollectivePreferences {
  const issuePrefs = preferences.get(collectiveIssueId);
  return (
    issuePrefs?.get(userId) || {
      visibleToOthers: false,
      emailUpdates: false,
      optInCoordination: false,
    }
  );
}

export function getTrendingIssues(category?: Category, limit = 10): CollectiveIssue[] {
  let results = Array.from(collectiveIssues.values());

  if (category) {
    results = results.filter((c) => c.issue.category === category);
  }

  // Sort by momentum and participant count
  return results
    .sort((a, b) => {
      const momentumScore = { rising: 3, stable: 2, declining: 1 };
      const aScore =
        momentumScore[a.momentum] * 100 + a.participantCount;
      const bScore =
        momentumScore[b.momentum] * 100 + b.participantCount;
      return bScore - aScore;
    })
    .slice(0, limit);
}

export function getRelatedIssues(issueId: string, limit = 5): CollectiveIssue[] {
  const issue = issues.get(issueId);
  if (!issue) return [];

  return Array.from(collectiveIssues.values())
    .filter((c) => c.issueId !== issueId && c.issue.category === issue.category)
    .slice(0, limit);
}

export function getStats(collectiveIssueId: string): CollectiveStats {
  const issueContributions = Array.from(contributions.values()).filter(
    (c) => c.collectiveIssueId === collectiveIssueId
  );

  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;

  return {
    totalParticipants: participants.get(collectiveIssueId)?.size || 0,
    totalContributions: issueContributions.length,
    contributionsByType: {
      fact: issueContributions.filter((c) => c.type === 'fact').length,
      anecdote: issueContributions.filter((c) => c.type === 'anecdote').length,
      evidence: issueContributions.filter((c) => c.type === 'evidence').length,
      proposal: issueContributions.filter((c) => c.type === 'proposal').length,
    },
    activityLast24h: Array.from(activities.values()).filter(
      (a) =>
        a.collectiveIssueId === collectiveIssueId &&
        now - a.timestamp.getTime() < day
    ).length,
    activityLast7d: Array.from(activities.values()).filter(
      (a) =>
        a.collectiveIssueId === collectiveIssueId &&
        now - a.timestamp.getTime() < 7 * day
    ).length,
  };
}

// ============================================
// Mutation Functions
// ============================================

export function createIssue(input: {
  title: string;
  summary: string;
  category: Category;
  locationScope: LocationScope;
  location?: string;
}): Issue {
  const id = generateId('issue', issueIdCounter++);
  const now = new Date();

  const issue: Issue = {
    id,
    ...input,
    status: 'draft',
    createdAt: now,
    updatedAt: now,
  };

  issues.set(id, issue);

  // Automatically create collective issue
  const collectiveId = generateId('collective', collectiveIssueIdCounter++);
  const collective: CollectiveIssue = {
    id: collectiveId,
    issueId: id,
    issue,
    aggregatedSummary: input.summary,
    participantCount: 1,
    complaintCount: 0,
    lastUpdated: now,
    lastActivity: now,
    momentum: 'stable',
    verified: false,
  };
  collectiveIssues.set(collectiveId, collective);

  return issue;
}

export function submitComplaint(input: {
  issueId: string;
  description: string;
  isAnonymous?: boolean;
  userId: string;
}): Complaint {
  const id = generateId('complaint', complaintIdCounter++);

  const complaint: Complaint = {
    id,
    issueId: input.issueId,
    userId: input.userId,
    description: input.description,
    isAnonymous: input.isAnonymous ?? true,
    createdAt: new Date(),
  };

  complaints.set(id, complaint);

  // Update collective issue count
  const collective = getCollectiveIssueByIssueId(input.issueId);
  if (collective) {
    collective.complaintCount++;
    collective.lastActivity = new Date();
  }

  return complaint;
}

export function joinCollectiveIssue(
  collectiveIssueId: string,
  userId: string
): CollectiveIssue | undefined {
  const collective = collectiveIssues.get(collectiveIssueId);
  if (!collective) return undefined;

  // Add participant
  if (!participants.has(collectiveIssueId)) {
    participants.set(collectiveIssueId, new Map());
  }

  const issueParticipants = participants.get(collectiveIssueId)!;
  if (!issueParticipants.has(userId)) {
    issueParticipants.set(userId, {
      id: userId,
      isAnonymous: true,
      joinedAt: new Date(),
      contributionCount: 0,
    });
    collective.participantCount++;
    collective.lastActivity = new Date();

    // Add activity
    const activityId = generateId('activity', activityIdCounter++);
    activities.set(activityId, {
      id: activityId,
      collectiveIssueId,
      type: 'join',
      description: 'New participant joined',
      timestamp: new Date(),
      userId,
    });
  }

  return collective;
}

export function leaveCollectiveIssue(
  collectiveIssueId: string,
  userId: string
): boolean {
  const issueParticipants = participants.get(collectiveIssueId);
  if (!issueParticipants?.has(userId)) return false;

  issueParticipants.delete(userId);

  const collective = collectiveIssues.get(collectiveIssueId);
  if (collective) {
    collective.participantCount = Math.max(0, collective.participantCount - 1);
  }

  return true;
}

export function addContribution(input: {
  collectiveIssueId: string;
  content: string;
  type: ContributionType;
  isAnonymous?: boolean;
  userId: string;
}): CollectiveContribution {
  const id = generateId('contrib', contributionIdCounter++);
  const now = new Date();

  const contribution: CollectiveContribution = {
    id,
    collectiveIssueId: input.collectiveIssueId,
    userId: input.userId,
    content: input.content,
    type: input.type,
    isAnonymous: input.isAnonymous ?? true,
    createdAt: now,
  };

  contributions.set(id, contribution);

  // Update participant contribution count
  const issueParticipants = participants.get(input.collectiveIssueId);
  const participant = issueParticipants?.get(input.userId);
  if (participant) {
    participant.contributionCount++;
  }

  // Update collective
  const collective = collectiveIssues.get(input.collectiveIssueId);
  if (collective) {
    collective.lastActivity = now;
  }

  // Add activity
  const activityId = generateId('activity', activityIdCounter++);
  activities.set(activityId, {
    id: activityId,
    collectiveIssueId: input.collectiveIssueId,
    type: 'contribution',
    description: `New ${input.type} contribution`,
    timestamp: now,
    userId: input.userId,
  });

  return contribution;
}

export function updateContribution(
  id: string,
  content: string,
  userId: string
): CollectiveContribution | undefined {
  const contribution = contributions.get(id);
  if (!contribution || contribution.userId !== userId) return undefined;

  contribution.content = content;
  contribution.updatedAt = new Date();

  return contribution;
}

export function deleteContribution(id: string, userId: string): boolean {
  const contribution = contributions.get(id);
  if (!contribution || contribution.userId !== userId) return false;

  contributions.delete(id);
  return true;
}

export function updatePreferences(
  collectiveIssueId: string,
  userId: string,
  input: Partial<UserCollectivePreferences>
): UserCollectivePreferences {
  if (!preferences.has(collectiveIssueId)) {
    preferences.set(collectiveIssueId, new Map());
  }

  const issuePrefs = preferences.get(collectiveIssueId)!;
  const current = issuePrefs.get(userId) || {
    visibleToOthers: false,
    emailUpdates: false,
    optInCoordination: false,
  };

  const updated = { ...current, ...input };
  issuePrefs.set(userId, updated);

  return updated;
}

export function editSummary(
  collectiveIssueId: string,
  summary: string
): CollectiveIssue | undefined {
  const collective = collectiveIssues.get(collectiveIssueId);
  if (!collective) return undefined;

  collective.aggregatedSummary = summary;
  collective.lastUpdated = new Date();

  // Add activity
  const activityId = generateId('activity', activityIdCounter++);
  activities.set(activityId, {
    id: activityId,
    collectiveIssueId,
    type: 'update',
    description: 'Summary updated',
    timestamp: new Date(),
  });

  return collective;
}
