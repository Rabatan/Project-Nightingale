import type { Category, CheckContext, Suggestion } from "@nightingale/core";

/**
 * A library rule. Rules are Nightingale's own judgement: they flag mistakes,
 * and (later) act as the gate that accepts or rejects engine candidates.
 */
export interface Rule {
  id: string;
  category: Category;
  description: string;
  /** Rules can be switched off by the user. */
  enabledByDefault: boolean;
  check(text: string, ctx: CheckContext): Suggestion[];
  /**
   * Optional veto for engine candidates: return false to reject a proposed
   * replacement. Used in the propose → verify flow.
   */
  accepts?(text: string, start: number, end: number, replacement: string): boolean;
}
