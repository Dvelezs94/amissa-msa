import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  checklistFolders,
  checklistTemplateRevisions,
  checklistTemplates,
} from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";
import { createId } from "@/lib/id";
import { recordAuditLog } from "@/lib/audit";
import {
  mapChecklistItemsToInsertRows,
  parseChecklistTemplateItemsFromClientJson,
} from "@/lib/checklist-items-from-payload";
import {
  resolveInitialChecklistRevisionStatus,
  shouldIncludeUnapprovedTemplatesParam,
} from "@/lib/checklist-template-approval";
import {
  approvedChecklistTemplateSqlCondition,
  getApprovedChecklistTemplateIdSet,
} from "@/lib/checklist-templates";
import { notifyCalidadUsersChecklistRevisionProposed } from "@/lib/notifications";
import { emitWorkflowEvent } from "@/lib/workflow-engine";
import { buildWorkflowEvent } from "@/lib/workflows";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(req.url);
  const includeUnapproved = shouldIncludeUnapprovedTemplatesParam(
    searchParams.get("includeUnapproved")
  );

  if (includeUnapproved) {
    const [list, approvedIds] = await Promise.all([
      db
        .select()
        .from(checklistTemplates)
        .orderBy(desc(checklistTemplates.createdAt)),
      getApprovedChecklistTemplateIdSet(),
    ]);
    return NextResponse.json(
      list.map((row) => ({ ...row, approved: approvedIds.has(row.id) }))
    );
  }

  const list = await db
    .select()
    .from(checklistTemplates)
    .where(approvedChecklistTemplateSqlCondition())
    .orderBy(desc(checklistTemplates.createdAt));
  return NextResponse.json(list.map((row) => ({ ...row, approved: true })));
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role === "calidad") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const name = (body.name ?? "").trim();
  if (!name) {
    return NextResponse.json({ error: "Name required" }, { status: 400 });
  }
  const description = body.description?.trim() || null;
  let folderId: string | null = null;
  if (body.folderId !== undefined && body.folderId !== null && body.folderId !== "") {
    const fid = String(body.folderId).trim();
    if (fid) {
      const folder = await db.query.checklistFolders.findFirst({
        where: eq(checklistFolders.id, fid),
      });
      if (!folder) {
        return NextResponse.json({ error: "Folder not found" }, { status: 400 });
      }
      folderId = fid;
    }
  }

  const id = createId();
  const revisionId = createId();
  const status = resolveInitialChecklistRevisionStatus(body.submissionAction);
  const revisionName =
    typeof body.revisionName === "string" && body.revisionName.trim()
      ? body.revisionName.trim()
      : "Revision 0";
  const rawItems = Array.isArray(body.items)
    ? (body.items as Array<Record<string, unknown>>)
    : [];
  const { items: parsed, error: parseError } =
    parseChecklistTemplateItemsFromClientJson(rawItems);
  if (parseError) {
    return NextResponse.json({ error: parseError }, { status: 400 });
  }
  const insertRows = mapChecklistItemsToInsertRows(parsed, createId);
  const snapshotItems = insertRows.map((row) => ({
    id: row.id,
    parentItemId: row.parentItemId,
    type: row.type,
    label: row.label,
    fieldType: row.fieldType,
    options: row.options,
    ...(row.isOptional ? { isOptional: true } : {}),
  }));
  const now = new Date();
  await db.insert(checklistTemplates).values({
    id,
    name,
    description,
    folderId,
  });
  await db.insert(checklistTemplateRevisions).values({
    id: revisionId,
    checklistTemplateId: id,
    revisionNumber: 0,
    name: revisionName,
    status,
    proposedByUserId: session.id,
    reviewedByUserId: null,
    reviewedAt: null,
    snapshot: {
      after: {
        name,
        description,
        items: snapshotItems,
      },
    },
    createdAt: now,
  });
  await recordAuditLog({
    entityType: "checklist_template",
    entityId: id,
    action: "created",
    userId: session.id,
    metadata: {
      name,
      description,
      revisionId,
      revisionNumber: 0,
      revisionName,
      status,
    },
  });

  if (status === "proposed") {
    await notifyCalidadUsersChecklistRevisionProposed({
      templateId: id,
      revisionId,
      templateName: name,
      revisionName,
      proposedByUserId: session.id,
      proposedByName: session.name ?? null,
    });
    await emitWorkflowEvent(
      buildWorkflowEvent({
        type: "checklist_revision.proposed",
        entityType: "checklist_template",
        entityId: id,
        actorUserId: session.id,
        actorName: session.name,
        payload: {
          title: name,
          href: `/checklists/${id}/revisions/${revisionId}`,
          requesterId: session.id,
          revisionName,
        },
      })
    );
  }

  return NextResponse.json({ id, revisionId, status });
}
