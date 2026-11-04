/**
 * Offline checklist overlays, pending PATCH/media queue, and merge helpers.
 * Persistence (FileSystem) lives in the app; this module stays pure for tests.
 */

import type { ChecklistItemLike, ChecklistPatchPayload } from "./checklist-field-save";
import { applyChecklistItemLocalUpdate } from "./checklist-field-save";

export type ChecklistItemOverlay = {
  value?: unknown;
  completed?: boolean;
};

export type PendingChecklistPatch = {
  id: string;
  workOrderId: string;
  itemId: string;
  payload: ChecklistPatchPayload;
  updatedAt: number;
};

export type PendingMediaUpload = {
  id: string;
  workOrderId: string;
  kind: "checklist_photo" | "comment_attachment";
  localUri: string;
  filename: string;
  mimeType: string;
  /** Checklist field that will include this photo after upload. */
  itemId?: string;
  /** Optional comment text waiting with attachments (comment_attachment batches). */
  commentBody?: string;
  /** Group id so several comment files ship with one note. */
  commentGroupId?: string;
  createdAt: number;
};

export type WorkOrderDrafts = {
  number: Record<string, string>;
  text: Record<string, string>;
};

export type OfflineChecklistState = {
  version: 1;
  overlays: Record<string, Record<string, ChecklistItemOverlay>>;
  drafts: Record<string, WorkOrderDrafts>;
  pendingPatches: PendingChecklistPatch[];
  pendingMedia: PendingMediaUpload[];
};

export function emptyOfflineChecklistState(): OfflineChecklistState {
  return {
    version: 1,
    overlays: {},
    drafts: {},
    pendingPatches: [],
    pendingMedia: [],
  };
}

export function parseOfflineChecklistState(raw: unknown): OfflineChecklistState {
  if (!raw || typeof raw !== "object") return emptyOfflineChecklistState();
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1) return emptyOfflineChecklistState();
  return {
    version: 1,
    overlays:
      obj.overlays && typeof obj.overlays === "object"
        ? (obj.overlays as OfflineChecklistState["overlays"])
        : {},
    drafts:
      obj.drafts && typeof obj.drafts === "object"
        ? (obj.drafts as OfflineChecklistState["drafts"])
        : {},
    pendingPatches: Array.isArray(obj.pendingPatches)
      ? (obj.pendingPatches as PendingChecklistPatch[])
      : [],
    pendingMedia: Array.isArray(obj.pendingMedia)
      ? (obj.pendingMedia as PendingMediaUpload[])
      : [],
  };
}

/** True when a failed fetch is likely connectivity (keep local, queue sync). */
export function isTransientNetworkError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const m = error.message.toLowerCase();
  return (
    m.includes("network request failed") ||
    m.includes("failed to fetch") ||
    m.includes("network error") ||
    m.includes("timeout") ||
    m.includes("timed out") ||
    m.includes("the internet connection appears to be offline") ||
    m.includes("offline") ||
    m.includes("conexión") ||
    m.includes("conexion")
  );
}

export function upsertChecklistOverlay(
  state: OfflineChecklistState,
  workOrderId: string,
  itemId: string,
  payload: ChecklistPatchPayload
): OfflineChecklistState {
  const wo = { ...(state.overlays[workOrderId] ?? {}) };
  const prev = wo[itemId] ?? {};
  const next: ChecklistItemOverlay = { ...prev };
  if (payload.value !== undefined) next.value = payload.value;
  if (payload.completed !== undefined) next.completed = payload.completed;
  wo[itemId] = next;
  return {
    ...state,
    overlays: { ...state.overlays, [workOrderId]: wo },
  };
}

export function clearChecklistOverlayItem(
  state: OfflineChecklistState,
  workOrderId: string,
  itemId: string
): OfflineChecklistState {
  const wo = { ...(state.overlays[workOrderId] ?? {}) };
  if (!(itemId in wo)) return state;
  delete wo[itemId];
  const overlays = { ...state.overlays };
  if (Object.keys(wo).length === 0) delete overlays[workOrderId];
  else overlays[workOrderId] = wo;
  return { ...state, overlays };
}

export function setWorkOrderDrafts(
  state: OfflineChecklistState,
  workOrderId: string,
  drafts: WorkOrderDrafts
): OfflineChecklistState {
  const hasNumber = Object.keys(drafts.number).length > 0;
  const hasText = Object.keys(drafts.text).length > 0;
  const nextDrafts = { ...state.drafts };
  if (!hasNumber && !hasText) {
    delete nextDrafts[workOrderId];
  } else {
    nextDrafts[workOrderId] = {
      number: { ...drafts.number },
      text: { ...drafts.text },
    };
  }
  return { ...state, drafts: nextDrafts };
}

/**
 * Coalesce pending PATCHes for the same work order + item: keep the latest payload
 * (merge value/completed keys).
 */
export function enqueuePendingChecklistPatch(
  state: OfflineChecklistState,
  input: {
    workOrderId: string;
    itemId: string;
    payload: ChecklistPatchPayload;
    id?: string;
    now?: number;
  }
): OfflineChecklistState {
  const now = input.now ?? Date.now();
  const id = input.id ?? `patch-${input.workOrderId}-${input.itemId}-${now}`;
  const existingIdx = state.pendingPatches.findIndex(
    (p) => p.workOrderId === input.workOrderId && p.itemId === input.itemId
  );
  let pendingPatches = [...state.pendingPatches];
  if (existingIdx >= 0) {
    const prev = pendingPatches[existingIdx]!;
    pendingPatches[existingIdx] = {
      ...prev,
      payload: {
        ...prev.payload,
        ...input.payload,
      },
      updatedAt: now,
    };
  } else {
    pendingPatches.push({
      id,
      workOrderId: input.workOrderId,
      itemId: input.itemId,
      payload: { ...input.payload },
      updatedAt: now,
    });
  }
  const withOverlay = upsertChecklistOverlay(
    { ...state, pendingPatches },
    input.workOrderId,
    input.itemId,
    input.payload
  );
  return withOverlay;
}

export function removePendingChecklistPatch(
  state: OfflineChecklistState,
  workOrderId: string,
  itemId: string
): OfflineChecklistState {
  return {
    ...clearChecklistOverlayItem(state, workOrderId, itemId),
    pendingPatches: state.pendingPatches.filter(
      (p) => !(p.workOrderId === workOrderId && p.itemId === itemId)
    ),
  };
}

export function enqueuePendingMedia(
  state: OfflineChecklistState,
  media: PendingMediaUpload
): OfflineChecklistState {
  return {
    ...state,
    pendingMedia: [...state.pendingMedia, media],
  };
}

export function removePendingMedia(
  state: OfflineChecklistState,
  mediaId: string
): OfflineChecklistState {
  return {
    ...state,
    pendingMedia: state.pendingMedia.filter((m) => m.id !== mediaId),
  };
}

export function mergeChecklistWithOverlays<T extends ChecklistItemLike>(
  items: readonly T[],
  overlays: Record<string, ChecklistItemOverlay> | undefined
): T[] {
  if (!overlays || Object.keys(overlays).length === 0) return [...items];
  let next = [...items];
  for (const [itemId, overlay] of Object.entries(overlays)) {
    const payload: ChecklistPatchPayload = {};
    if (overlay.value !== undefined) payload.value = overlay.value;
    if (overlay.completed !== undefined) payload.completed = overlay.completed;
    if (payload.value === undefined && payload.completed === undefined) continue;
    next = applyChecklistItemLocalUpdate(next, itemId, payload);
  }
  return next;
}

/** Replace a local file URI with a remote URL inside a photo field value. */
export function replacePhotoUriInValue(
  value: unknown,
  fromUri: string,
  toUri: string
): unknown {
  if (Array.isArray(value)) {
    return value.map((v) => (typeof v === "string" && v === fromUri ? toUri : v));
  }
  if (typeof value === "string" && value === fromUri) return toUri;
  return value;
}

export function offlineQueueHasPending(state: OfflineChecklistState): boolean {
  return state.pendingPatches.length > 0 || state.pendingMedia.length > 0;
}

export function pendingCountForWorkOrder(
  state: OfflineChecklistState,
  workOrderId: string
): number {
  const patches = state.pendingPatches.filter((p) => p.workOrderId === workOrderId).length;
  const media = state.pendingMedia.filter((m) => m.workOrderId === workOrderId).length;
  return patches + media;
}
