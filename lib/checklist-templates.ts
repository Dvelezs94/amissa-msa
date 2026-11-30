import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  checklistTemplateItems,
  checklistTemplateRevisions,
  checklistTemplates,
} from "@/lib/db/schema";
import { isChecklistTemplateApprovedFromState } from "@/lib/checklist-template-approval";

/**
 * SQL predicate matching checklist templates that have been approved by calidad
 * (or legacy templates that already have published items).
 */
export function approvedChecklistTemplateSqlCondition() {
  return sql`(
    EXISTS (
      SELECT 1 FROM ${checklistTemplateRevisions}
      WHERE ${checklistTemplateRevisions.checklistTemplateId} = ${checklistTemplates.id}
        AND ${checklistTemplateRevisions.status} = 'approved'
    )
    OR EXISTS (
      SELECT 1 FROM ${checklistTemplateItems}
      WHERE ${checklistTemplateItems.checklistTemplateId} = ${checklistTemplates.id}
    )
  )`;
}

export async function getChecklistTemplateById(id: string) {
  const template = await db.query.checklistTemplates.findFirst({
    where: eq(checklistTemplates.id, id),
  });
  if (!template) return null;
  const [items, approvedRev] = await Promise.all([
    db.query.checklistTemplateItems.findMany({
      where: eq(checklistTemplateItems.checklistTemplateId, id),
      orderBy: (items, { asc: a }) => [a(items.sortOrder)],
    }),
    db.query.checklistTemplateRevisions.findFirst({
      where: and(
        eq(checklistTemplateRevisions.checklistTemplateId, id),
        eq(checklistTemplateRevisions.status, "approved")
      ),
      columns: { id: true },
    }),
  ]);
  const approved = isChecklistTemplateApprovedFromState({
    hasApprovedRevision: Boolean(approvedRev),
    publishedItemCount: items.length,
  });
  return { ...template, items, approved };
}

export async function isChecklistTemplateApprovedById(id: string): Promise<boolean> {
  const rows = await db
    .select({ id: checklistTemplates.id })
    .from(checklistTemplates)
    .where(and(eq(checklistTemplates.id, id), approvedChecklistTemplateSqlCondition()))
    .limit(1);
  return rows.length > 0;
}

export async function listApprovedChecklistTemplateOptions(): Promise<
  Array<{ id: string; name: string }>
> {
  return db
    .select({ id: checklistTemplates.id, name: checklistTemplates.name })
    .from(checklistTemplates)
    .where(approvedChecklistTemplateSqlCondition())
    .orderBy(asc(checklistTemplates.name));
}

export async function getApprovedChecklistTemplateIdSet(): Promise<Set<string>> {
  const rows = await db
    .select({ id: checklistTemplates.id })
    .from(checklistTemplates)
    .where(approvedChecklistTemplateSqlCondition());
  return new Set(rows.map((r) => r.id));
}
