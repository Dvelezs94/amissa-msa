import { desc, eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getChecklistTemplateById } from "@/lib/checklist-templates";
import {
  buildInitialForDraft,
  type ChecklistInitial,
} from "@/lib/checklist-template-revisions-ui";
import { db } from "@/lib/db";
import { checklistTemplateRevisions } from "@/lib/db/schema";
import { ChecklistTemplateForm } from "../../../ChecklistTemplateForm";

export default async function NewChecklistRevisionPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role === "calidad") {
    redirect(`/checklists/${params.id}/revisions`);
  }

  const template = await getChecklistTemplateById(params.id);
  if (!template) notFound();

  let initial: ChecklistInitial = template;
  if (!template.approved) {
    const latest = await db.query.checklistTemplateRevisions.findFirst({
      where: eq(checklistTemplateRevisions.checklistTemplateId, params.id),
      orderBy: [
        desc(checklistTemplateRevisions.revisionNumber),
        desc(checklistTemplateRevisions.createdAt),
      ],
    });
    if (latest?.snapshot?.after) {
      initial = buildInitialForDraft(latest.snapshot.after, template);
    }
  }

  return (
    <div className="space-y-4">
      <p className="max-w-2xl text-sm text-zinc-600">
        Indica un nombre de revisión y modifica la plantilla respecto a la versión publicada. Puedes
        guardar como borrador tantas veces como necesites; al enviar a revisión, calidad decidirá si se
        fusiona con la plantilla publicada.
      </p>
      <ChecklistTemplateForm
        templateId={params.id}
        initial={initial}
        cancelHref={`/checklists/${params.id}/revisions`}
        revisionsHubHref={`/checklists/${params.id}/revisions`}
      />
    </div>
  );
}
