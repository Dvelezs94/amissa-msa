import { describe, expect, it } from "vitest";
import {
  clearChecklistOverlayItem,
  emptyOfflineChecklistState,
  enqueuePendingChecklistPatch,
  enqueuePendingMedia,
  isTransientNetworkError,
  mergeChecklistWithOverlays,
  offlineQueueHasPending,
  parseOfflineChecklistState,
  pendingCountForWorkOrder,
  removePendingChecklistPatch,
  removePendingMedia,
  replacePhotoUriInValue,
  setWorkOrderDrafts,
  upsertChecklistOverlay,
} from "../../lib/offline-checklist-sync";

describe("isTransientNetworkError", () => {
  it("detects RN / browser network failures", () => {
    expect(isTransientNetworkError(new Error("Network request failed"))).toBe(true);
    expect(isTransientNetworkError(new Error("Failed to fetch"))).toBe(true);
    expect(isTransientNetworkError(new Error("timeout"))).toBe(true);
    expect(isTransientNetworkError(new Error("Sesion expirada"))).toBe(false);
    expect(isTransientNetworkError(new Error("API error"))).toBe(false);
  });
});

describe("overlays + merge", () => {
  it("merges overlay values over server checklist", () => {
    const items = [
      { id: "a", type: "custom_field", fieldType: "text", value: "old", completed: null },
      { id: "b", type: "step", value: null, completed: false },
    ];
    const state = upsertChecklistOverlay(emptyOfflineChecklistState(), "wo1", "a", {
      value: "new",
    });
    const merged = mergeChecklistWithOverlays(items, state.overlays.wo1);
    expect(merged[0]?.value).toBe("new");
    expect(merged[1]?.completed).toBe(false);
  });

  it("clears overlay items", () => {
    let state = upsertChecklistOverlay(emptyOfflineChecklistState(), "wo1", "a", {
      value: "x",
    });
    state = clearChecklistOverlayItem(state, "wo1", "a");
    expect(state.overlays.wo1).toBeUndefined();
  });
});

describe("pending patches", () => {
  it("coalesces patches for the same item", () => {
    let state = enqueuePendingChecklistPatch(emptyOfflineChecklistState(), {
      workOrderId: "wo1",
      itemId: "a",
      payload: { value: "one" },
      now: 1,
    });
    state = enqueuePendingChecklistPatch(state, {
      workOrderId: "wo1",
      itemId: "a",
      payload: { value: "two", completed: true },
      now: 2,
    });
    expect(state.pendingPatches).toHaveLength(1);
    expect(state.pendingPatches[0]?.payload).toEqual({ value: "two", completed: true });
    expect(state.overlays.wo1?.a).toEqual({ value: "two", completed: true });
  });

  it("removes pending patch and overlay after sync", () => {
    let state = enqueuePendingChecklistPatch(emptyOfflineChecklistState(), {
      workOrderId: "wo1",
      itemId: "a",
      payload: { value: "x" },
    });
    state = removePendingChecklistPatch(state, "wo1", "a");
    expect(state.pendingPatches).toHaveLength(0);
    expect(state.overlays.wo1).toBeUndefined();
  });
});

describe("media + drafts + parse", () => {
  it("tracks pending media and counts", () => {
    let state = enqueuePendingMedia(emptyOfflineChecklistState(), {
      id: "m1",
      workOrderId: "wo1",
      kind: "checklist_photo",
      localUri: "file:///tmp/a.jpg",
      filename: "a.jpg",
      mimeType: "image/jpeg",
      itemId: "photo1",
      createdAt: 1,
    });
    expect(offlineQueueHasPending(state)).toBe(true);
    expect(pendingCountForWorkOrder(state, "wo1")).toBe(1);
    state = removePendingMedia(state, "m1");
    expect(offlineQueueHasPending(state)).toBe(false);
  });

  it("stores and clears drafts", () => {
    let state = setWorkOrderDrafts(emptyOfflineChecklistState(), "wo1", {
      number: { n1: "3" },
      text: {},
    });
    expect(state.drafts.wo1?.number.n1).toBe("3");
    state = setWorkOrderDrafts(state, "wo1", { number: {}, text: {} });
    expect(state.drafts.wo1).toBeUndefined();
  });

  it("replaces local photo URIs after upload", () => {
    expect(
      replacePhotoUriInValue(["file:///a.jpg", "https://x/b.jpg"], "file:///a.jpg", "/api/b")
    ).toEqual(["/api/b", "https://x/b.jpg"]);
  });

  it("parses persisted JSON safely", () => {
    expect(parseOfflineChecklistState(null).version).toBe(1);
    expect(parseOfflineChecklistState({ version: 2 }).pendingPatches).toEqual([]);
    const ok = parseOfflineChecklistState({
      version: 1,
      overlays: { wo: { i: { value: 1 } } },
      drafts: {},
      pendingPatches: [],
      pendingMedia: [],
    });
    expect(ok.overlays.wo?.i?.value).toBe(1);
  });
});
