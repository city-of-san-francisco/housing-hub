// Categories for SF city data
export const CATEGORIES = [
  'economy_community',
  'city_management_ethics',
  'transportation',
  'public_safety',
  'health_social_services',
  'geographic_boundaries',
  'energy_environment',
  'housing_buildings',
  'city_infrastructure',
  'culture_recreation',
] as const;

export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  economy_community: 'Economy & Community',
  city_management_ethics: 'City Management & Ethics',
  transportation: 'Transportation',
  public_safety: 'Public Safety',
  health_social_services: 'Health & Social Services',
  geographic_boundaries: 'Geographic Locations & Boundaries',
  energy_environment: 'Energy & Environment',
  housing_buildings: 'Housing & Buildings',
  city_infrastructure: 'City Infrastructure',
  culture_recreation: 'Culture & Recreation',
};

export const CATEGORY_DESCRIPTIONS: Record<Category, string> = {
  economy_community: 'Business licenses, economic development, community organizations',
  city_management_ethics: 'City budgets, employee data, campaign finance, ethics filings',
  transportation: 'Muni routes, bike lanes, parking meters, traffic incidents, SFO data',
  public_safety: 'Crime incidents, fire calls, 911 data, code enforcement',
  health_social_services: 'Health inspections, social services, childcare, senior programs',
  geographic_boundaries: 'Neighborhood boundaries, zoning, parcel data, GIS layers',
  energy_environment: 'Energy usage, solar permits, air quality, recycling data',
  housing_buildings: 'Building permits, rent control, evictions, housing inventory',
  city_infrastructure: 'Street maintenance, 311 requests, facility data',
  culture_recreation: 'Park permits, events, museum data, public art',
};

export interface ClassificationResult {
  category: Category;
  confidence: number;
  keywords: string[];
  reasoning: string;
}

export interface TranscriptResult {
  text: string;
  confidence: number;
  language?: string;
}

export interface SearchResult {
  id: string;
  score: number;
  title?: string;
  preview?: string;
  content?: string;
  content_url?: string;
  metadata?: Record<string, unknown>;
  keywords?: string[];
  category?: Category;
}

export interface SearchResponse {
  results: SearchResult[];
  query: string;
  source: 'local' | 'database';
  category?: Category | null;
  timing?: number;
}

// Complaint detection result from chat API
export interface ComplaintInfo {
  isComplaint: boolean;
  confidence: number;
  suggestedIssueTitle?: string;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  sources?: SearchResult[];
  isStreaming?: boolean;
  complaint?: ComplaintInfo;
}

// ============================================
// Collective Issues / Inquisition Types
// ============================================

export const ISSUE_STATUSES = ['draft', 'active', 'escalated', 'archived'] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];

export const CONTRIBUTION_TYPES = ['fact', 'anecdote', 'evidence', 'proposal'] as const;
export type ContributionType = (typeof CONTRIBUTION_TYPES)[number];

export const LOCATION_SCOPES = ['city', 'district', 'neighborhood', 'agency'] as const;
export type LocationScope = (typeof LOCATION_SCOPES)[number];

export interface Issue {
  id: string;
  title: string;
  summary: string;
  category: Category;
  locationScope: LocationScope;
  location?: string; // e.g., "Mission District", "SFMTA"
  status: IssueStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface Complaint {
  id: string;
  issueId: string;
  userId: string;
  description: string;
  createdAt: Date;
  isAnonymous: boolean;
}

export interface CollectiveIssue {
  id: string;
  issueId: string;
  issue: Issue;
  aggregatedSummary: string; // LLM-assisted, editable
  participantCount: number;
  complaintCount: number;
  lastUpdated: Date;
  lastActivity: Date;
  momentum: 'rising' | 'stable' | 'declining';
  verified: boolean;
  // Optional fields from GraphQL extended queries
  recentContributions?: CollectiveContribution[];
  recentActivity?: CollectiveIssueActivity[];
  stats?: CollectiveStats;
}

export interface CollectiveContribution {
  id: string;
  collectiveIssueId: string;
  userId: string;
  content: string;
  type: ContributionType;
  createdAt: Date;
  updatedAt?: Date;
  isAnonymous: boolean;
  authorDisplayName?: string; // Shown when not anonymous
}

export interface Participant {
  id: string;
  displayName?: string; // Anonymous by default
  isAnonymous: boolean;
  joinedAt: Date;
  contributionCount: number;
}

export interface CollectiveIssueActivity {
  id: string;
  collectiveIssueId: string;
  type: 'join' | 'contribution' | 'update' | 'escalation';
  description: string;
  timestamp: Date;
  userId?: string;
}

// User preferences for collective participation
export interface UserCollectivePreferences {
  visibleToOthers: boolean;
  emailUpdates: boolean;
  optInCoordination: boolean;
}

// Summary stats for the collective
export interface CollectiveStats {
  totalParticipants: number;
  totalContributions: number;
  contributionsByType: Record<ContributionType, number>;
  activityLast24h: number;
  activityLast7d: number;
}
