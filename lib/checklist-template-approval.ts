import type { EditableRevisionStatus } from "@/lib/checklist-revision-save";

export const UNAPPROVED_CHECKLIST_TEMPLATE_ERROR =
  "La plantilla de checklist aún no ha sido aprobada por calidad";

/**
 * Initial revision (Revision 0) must go through calidad supervision before becoming active.
 * Defaults to "proposed" so creating a template submits it for review immediately;
 * passing "save" stores Revision 0 as a draft instead.
 */
export function resolveInitialChecklistRevisionStatus(
  submissionAction?: unknown
): EditableRevisionStatus {
  if (submissionAction === "save") return "draft";
  return "proposed";
}

/**
 * Whether a checklist template has an approved/published version available for assignment.
 * - Any template with at least one "approved" revision is approved (even with 0 items).
 * - Legacy/seeded templates that already have published rows in checklist_template_items are approved.
 * - Newly created templates before calidad approval have neither, so they are NOT approved.
 */
export function isChecklistTemplateApprovedFromState(input: {
  hasApprovedRevision: boolean;
  publishedItemCount: number;
}): boolean {
  return input.hasApprovedRevision || input.publishedItemCount > 0;
}

/** Whether GET /api/checklist-templates should include unapproved templates (management UI). */
export function shouldIncludeUnapprovedTemplatesParam(
  param: string | null | undefined
): boolean {
  return param === "1" || param === "true";
}
