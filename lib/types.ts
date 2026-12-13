// Row types for Supabase tables (see supabase/migrations).
import type { Frequency } from "./config";

export type Role = "founder" | "validator" | "both";
export type IdeaStatus = "saved" | "shortlisted" | "archived";
export type Verdict = "go" | "pivot" | "stop";

export interface Profile {
  id: string;
  name: string | null;
  role: Role | null;
  is_admin: boolean;
  state: string | null;
  interests: string[];
  skills: string | null;
  points: number;
  onboarded: boolean;
}

export interface WasteStream {
  id: number;
  slug: string;
  name_en: string;
  name_ms: string;
  icon: string;
}

export interface Idea {
  id: string;
  owner_id: string;
  stream_id: number | null;
  title: string;
  concept: string;
  customer: string;
  revenue_model: string;
  impact: string;
  status: IdeaStatus;
  rank: number;
  source: "ai" | "manual" | "remix";
  created_at: string;
}

export interface ConceptText {
  title: string;
  problem: string;
  solution: string;
  impact: string;
  canvas: Canvas;
}

export interface Canvas {
  inputs: string;
  waste_reused: string;
  customers: string;
  revenue: string;
  cost: string;
}

export interface Concept {
  id: string;
  idea_id: string | null;
  owner_id: string;
  stream_id: number | null;
  title: string;
  image_url: string | null;
  problem: string;
  solution: string;
  price_min: number;
  price_max: number;
  impact: string;
  canvas: Canvas | null;
  /** AI translation into the other language (migration 0004; missing before it runs). */
  translations?: Partial<Record<"en" | "ms", ConceptText>> | null;
  published: boolean;
  hidden: boolean;
  featured: boolean;
  created_at: string;
}

export interface ConceptStats {
  total_votes: number;
  yes_votes: number;
  demand_score: number;
  median_price: number | null;
  prices: number[];
  frequency: Record<Frequency, number>;
  /** Same, counting only people who said "would buy" (added in migration 0003). */
  frequency_yes?: Record<Frequency, number>;
  states: { state: string; votes: number; yes: number }[];
  reasons: string[];
  interest_count: number;
}

export interface ReportDetails {
  headline: string;
  strengths: string[];
  risks: string[];
  next_steps: string[];
  /** "rules" when every AI model was busy and the report was written from the numbers. */
  source?: "ai" | "rules";
}

export interface Report {
  id: string;
  concept_id: string;
  demand_score: number;
  vote_count: number;
  median_price: number | null;
  verdict: Verdict;
  summary: string;
  details: ReportDetails;
  created_at: string;
}

export interface Comment {
  id: string;
  concept_id: string;
  user_id: string;
  body: string;
  hidden: boolean;
  created_at: string;
}
