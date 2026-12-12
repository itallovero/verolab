import type { TechnicalEvaluation } from "./technical-evaluation";

// Tipos das entidades principais (espelham supabase/migrations). Mantenha sincronizado.
export type PublicationStatus = "draft" | "published" | "archived";
export type ExperimentKind = "competition" | "individual_test" | "news" | "demo" | "study" | "informative";
export type ExperimentStage = "planned" | "in_progress" | "completed" | "cancelled";
export type PollStatus = "draft" | "scheduled" | "cancelled";
export type PollState = "draft" | "scheduled" | "open" | "closed" | "cancelled";
export type MaterialType =
  | "game" | "site" | "app" | "repository" | "pdf" | "document" | "spreadsheet" | "presentation"
  | "report" | "image" | "video" | "zip" | "code" | "automation" | "link" | "other";

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  sort_order: number;
  status: "active" | "archived";
}

export interface Provider {
  id: string;
  slug: string;
  name: string;
  website: string | null;
  logo_url: string | null;
  status: "active" | "archived";
}

export interface AiModel {
  id: string;
  slug: string;
  provider_id: string;
  name: string;
  family: string | null;
  version: string | null;
  platform: string | null;
  description: string | null;
  logo_url: string | null;
  website: string | null;
  category: string | null;
  info_source: "organizer" | "verified";
  status: "active" | "archived";
  provider?: Provider | null;
}

export interface SocialLink {
  platform: string;
  url: string;
  title?: string;
}

export interface Experiment {
  id: string;
  code: string;
  slug: string;
  name: string;
  title: string;
  summary: string | null;
  description: string | null;
  kind: ExperimentKind;
  category_id: string | null;
  status: PublicationStatus;
  stage: ExperimentStage;
  experiment_date: string | null;
  duration_label: string | null;
  cover_url: string | null;
  cover_alt: string | null;
  what_was_tested: string | null;
  motivation: string | null;
  objective: string | null;
  conditions: string | null;
  methodology: string | null;
  rules: string | null;
  deadline_label: string | null;
  budget_label: string | null;
  tools: string | null;
  resources: string | null;
  human_intervention: string | null;
  execution_conditions: string | null;
  limitations: string | null;
  organizer_note: string | null;
  technical_evaluation?: TechnicalEvaluation | null;
  requires_desktop: boolean;
  social_links: SocialLink[];
  related_experiment_ids: string[];
  is_featured: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  category?: Category | null;
}

export interface Participant {
  id: string;
  experiment_id: string;
  model_id: string | null;
  company: string | null;
  model_name: string;
  model_version: string | null;
  platform: string | null;
  project_name: string | null;
  description: string | null;
  features: string[];
  dev_time_value: number | null;
  dev_time_unit: "seconds" | "minutes" | "hours" | "days" | null;
  dev_time_approximate: boolean;
  cost_amount: number | null;
  cost_currency: string | null;
  play_url: string | null;
  repo_url: string | null;
  commit_sha: string | null;
  delivered_version: string | null;
  delivered_at: string | null;
  notes: string | null;
  sort_order: number;
  model?: (AiModel & { provider?: Provider | null }) | null;
}

export interface Material {
  id: string;
  experiment_id: string;
  participant_id: string | null;
  title: string;
  description: string | null;
  type: MaterialType;
  url: string | null;
  storage_path: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  version: string | null;
  supersedes_id: string | null;
  status: PublicationStatus;
  sort_order: number;
  published_at: string | null;
  created_at: string;
}

export interface Prompt {
  id: string;
  code: string;
  slug: string;
  title: string;
  description: string | null;
  category_id: string | null;
  status: PublicationStatus;
  current_version_id: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  category?: Category | null;
}

export interface PromptVersion {
  id: string;
  prompt_id: string;
  version: number;
  content: string;
  format: "text" | "markdown" | "json";
  sha256: string;
  change_note: string | null;
  source_filename: string | null;
  created_at: string;
}

export interface Poll {
  id: string;
  experiment_id: string;
  status: PollStatus;
  opens_at: string | null;
  closes_at: string | null;
  results_visibility: "after_close" | "live";
  rules: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
}

export interface PollResultRow {
  participant_id: string;
  votes: number;
  percentage: number;
  rank: number;
  is_winner: boolean;
  is_tie: boolean;
}

export interface PollResults {
  poll_id: string;
  state: PollState;
  visible: boolean;
  final?: boolean;
  opens_at: string | null;
  closes_at: string | null;
  server_time: string;
  total_valid?: number;
  invalidated?: number;
  has_winner?: boolean;
  results?: PollResultRow[];
}

export interface RankingRow {
  model_id: string;
  model_slug: string;
  model_name: string;
  model_version: string | null;
  provider_name: string;
  disputed: number;
  valid_results: number;
  wins: number;
  losses: number;
  ties: number;
  win_rate: number | null;
  votes_received: number;
  categories: string[];
  rank_position: number | null;
}

export interface ModelHistoryRow {
  experiment_code: string;
  experiment_slug: string;
  experiment_title: string;
  category_name: string | null;
  poll_state: PollState;
  outcome: "win" | "loss" | "tie" | "pending" | "no_votes" | "cancelled";
  votes: number | null;
  total: number | null;
  dev_time_value: number | null;
  dev_time_unit: string | null;
  closes_at: string | null;
}

export interface ChangelogEntry {
  id: number;
  experiment_id: string;
  summary: string;
  fields: string[];
  created_at: string;
}
