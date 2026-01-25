import { makeExecutableSchema } from '@graphql-tools/schema';
import { resolvers } from './resolvers';

const typeDefs = `#graphql
  scalar JSON
  scalar DateTime

  # ============================================
  # Core Enums
  # ============================================

  enum Category {
    ECONOMY_COMMUNITY
    CITY_MANAGEMENT_ETHICS
    TRANSPORTATION
    PUBLIC_SAFETY
    HEALTH_SOCIAL_SERVICES
    GEOGRAPHIC_BOUNDARIES
    ENERGY_ENVIRONMENT
    HOUSING_BUILDINGS
    CITY_INFRASTRUCTURE
    CULTURE_RECREATION
  }

  enum IssueStatus {
    DRAFT
    ACTIVE
    ESCALATED
    ARCHIVED
  }

  enum ContributionType {
    FACT
    ANECDOTE
    EVIDENCE
    PROPOSAL
  }

  enum LocationScope {
    CITY
    DISTRICT
    NEIGHBORHOOD
    AGENCY
  }

  enum Momentum {
    RISING
    STABLE
    DECLINING
  }

  enum ActivityType {
    JOIN
    CONTRIBUTION
    UPDATE
    ESCALATION
  }

  # ============================================
  # Category Types
  # ============================================

  type CategoryInfo {
    id: Category!
    label: String!
    description: String!
  }

  # ============================================
  # Search & Chat Types
  # ============================================

  type TranscriptResult {
    text: String!
    confidence: Float!
    language: String
  }

  type ClassificationResult {
    category: Category!
    confidence: Float!
    keywords: [String!]!
    reasoning: String!
  }

  type SearchResult {
    id: ID!
    score: Float!
    title: String
    preview: String
    content: String
    category: Category
    metadata: JSON
    keywords: [String!]
  }

  type SearchResponse {
    results: [SearchResult!]!
    query: String!
    category: Category
    source: String!
    timing: Int
  }

  input MessageInput {
    role: String!
    content: String!
  }

  input ChatInput {
    message: String!
    category: Category
    history: [MessageInput!]
  }

  type ChatResponse {
    message: String!
    sources: [SearchResult!]!
    category: Category
    timing: Int
  }

  # ============================================
  # Collective Issue Types (PRD: Third Screen)
  # ============================================

  type Issue {
    id: ID!
    title: String!
    summary: String!
    category: Category!
    locationScope: LocationScope!
    location: String
    status: IssueStatus!
    createdAt: DateTime!
    updatedAt: DateTime!
  }

  type Complaint {
    id: ID!
    issueId: ID!
    userId: ID!
    description: String!
    createdAt: DateTime!
    isAnonymous: Boolean!
  }

  type CollectiveIssue {
    id: ID!
    issueId: ID!
    issue: Issue!
    aggregatedSummary: String!
    participantCount: Int!
    complaintCount: Int!
    lastUpdated: DateTime!
    lastActivity: DateTime!
    momentum: Momentum!
    verified: Boolean!
    recentContributions: [CollectiveContribution!]!
    recentActivity: [CollectiveActivity!]!
    stats: CollectiveStats!
  }

  type CollectiveContribution {
    id: ID!
    collectiveIssueId: ID!
    userId: ID!
    content: String!
    type: ContributionType!
    createdAt: DateTime!
    updatedAt: DateTime
    isAnonymous: Boolean!
    authorDisplayName: String
  }

  type Participant {
    id: ID!
    displayName: String
    isAnonymous: Boolean!
    joinedAt: DateTime!
    contributionCount: Int!
  }

  type CollectiveActivity {
    id: ID!
    collectiveIssueId: ID!
    type: ActivityType!
    description: String!
    timestamp: DateTime!
    userId: ID
  }

  type CollectiveStats {
    totalParticipants: Int!
    totalContributions: Int!
    contributionsByType: ContributionsByType!
    activityLast24h: Int!
    activityLast7d: Int!
  }

  type ContributionsByType {
    fact: Int!
    anecdote: Int!
    evidence: Int!
    proposal: Int!
  }

  type UserCollectivePreferences {
    visibleToOthers: Boolean!
    emailUpdates: Boolean!
    optInCoordination: Boolean!
  }

  # ============================================
  # Input Types for Mutations
  # ============================================

  input CreateIssueInput {
    title: String!
    summary: String!
    category: Category!
    locationScope: LocationScope!
    location: String
  }

  input CreateComplaintInput {
    issueId: ID!
    description: String!
    isAnonymous: Boolean
  }

  input CreateContributionInput {
    collectiveIssueId: ID!
    content: String!
    type: ContributionType!
    isAnonymous: Boolean
  }

  input UpdateContributionInput {
    id: ID!
    content: String!
  }

  input UpdatePreferencesInput {
    visibleToOthers: Boolean
    emailUpdates: Boolean
    optInCoordination: Boolean
  }

  # ============================================
  # Queries
  # ============================================

  type Query {
    # Search & Categories
    search(query: String!, category: Category, limit: Int): SearchResponse!
    categories: [CategoryInfo!]!

    # Collective Issues
    collectiveIssue(id: ID!): CollectiveIssue
    collectiveIssueByIssueId(issueId: ID!): CollectiveIssue
    collectiveIssues(
      category: Category
      status: IssueStatus
      limit: Int
      offset: Int
    ): [CollectiveIssue!]!

    # Issue lookup
    issue(id: ID!): Issue
    issuesByCategory(category: Category!, limit: Int): [Issue!]!

    # Contributions
    contributions(collectiveIssueId: ID!, limit: Int, offset: Int): [CollectiveContribution!]!
    myContributions(collectiveIssueId: ID!): [CollectiveContribution!]!

    # Participants
    participants(collectiveIssueId: ID!, limit: Int): [Participant!]!

    # Activity feed
    activity(collectiveIssueId: ID!, limit: Int): [CollectiveActivity!]!

    # User preferences
    myPreferences(collectiveIssueId: ID!): UserCollectivePreferences

    # Discovery - find related/similar issues
    relatedIssues(issueId: ID!, limit: Int): [CollectiveIssue!]!
    trendingIssues(category: Category, limit: Int): [CollectiveIssue!]!
  }

  # ============================================
  # Mutations
  # ============================================

  type Mutation {
    # Search & Chat
    transcribe(audio: String!): TranscriptResult!
    classify(text: String!): ClassificationResult!
    chat(input: ChatInput!): ChatResponse!

    # Issue Management
    createIssue(input: CreateIssueInput!): Issue!

    # Complaints
    submitComplaint(input: CreateComplaintInput!): Complaint!

    # Collective Issue Participation
    joinCollectiveIssue(collectiveIssueId: ID!): CollectiveIssue!
    leaveCollectiveIssue(collectiveIssueId: ID!): Boolean!

    # Contributions
    addContribution(input: CreateContributionInput!): CollectiveContribution!
    updateContribution(input: UpdateContributionInput!): CollectiveContribution!
    deleteContribution(id: ID!): Boolean!

    # Preferences
    updatePreferences(collectiveIssueId: ID!, input: UpdatePreferencesInput!): UserCollectivePreferences!

    # Aggregated Summary (LLM-assisted)
    regenerateSummary(collectiveIssueId: ID!): CollectiveIssue!
    editSummary(collectiveIssueId: ID!, summary: String!): CollectiveIssue!

    # Coordination opt-in
    optInCoordination(collectiveIssueId: ID!): Boolean!
    optOutCoordination(collectiveIssueId: ID!): Boolean!
  }
`;

export const schema = makeExecutableSchema({
  typeDefs,
  resolvers,
});
