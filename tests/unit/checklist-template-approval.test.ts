import { describe, expect, it } from "vitest";
import {
  isChecklistTemplateApprovedFromState,
  resolveInitialChecklistRevisionStatus,
  shouldIncludeUnapprovedTemplatesParam,
  UNAPPROVED_CHECKLIST_TEMPLATE_ERROR,
} from "@/lib/checklist-template-approval";

describe("resolveInitialChecklistRevisionStatus", () => {
  it("defaults to proposed so initial version requires calidad supervision", () => {
    expect(resolveInitialChecklistRevisionStatus(undefined)).toBe("proposed");
    expect(resolveInitialChecklistRevisionStatus(null)).toBe("proposed");
    expect(resolveInitialChecklistRevisionStatus("submit_review")).toBe("proposed");
    expect(resolveInitialChecklistRevisionStatus("approved")).toBe("proposed");
  });

  it("allows saving Revision 0 as a draft when explicitly requested", () => {
    expect(resolveInitialChecklistRevisionStatus("save")).toBe("draft");
  });
});

describe("isChecklistTemplateApprovedFromState", () => {
  it("returns false for a newly created template awaiting initial approval", () => {
    expect(
      isChecklistTemplateApprovedFromState({
        hasApprovedRevision: false,
        publishedItemCount: 0,
      })
    ).toBe(false);
  });

  it("returns true once at least one revision is approved (even with 0 items)", () => {
    expect(
      isChecklistTemplateApprovedFromState({
        hasApprovedRevision: true,
        publishedItemCount: 0,
      })
    ).toBe(true);
    expect(
      isChecklistTemplateApprovedFromState({
        hasApprovedRevision: true,
        publishedItemCount: 4,
      })
    ).toBe(true);
  });

  it("returns true for legacy/seeded templates that already have published items", () => {
    expect(
      isChecklistTemplateApprovedFromState({
        hasApprovedRevision: false,
        publishedItemCount: 3,
      })
    ).toBe(true);
  });
});

describe("shouldIncludeUnapprovedTemplatesParam", () => {
  it("defaults to false so dropdowns only receive approved templates", () => {
    expect(shouldIncludeUnapprovedTemplatesParam(null)).toBe(false);
    expect(shouldIncludeUnapprovedTemplatesParam(undefined)).toBe(false);
    expect(shouldIncludeUnapprovedTemplatesParam("")).toBe(false);
    expect(shouldIncludeUnapprovedTemplatesParam("0")).toBe(false);
    expect(shouldIncludeUnapprovedTemplatesParam("false")).toBe(false);
  });

  it("returns true for 1 or true", () => {
    expect(shouldIncludeUnapprovedTemplatesParam("1")).toBe(true);
    expect(shouldIncludeUnapprovedTemplatesParam("true")).toBe(true);
  });
});

describe("UNAPPROVED_CHECKLIST_TEMPLATE_ERROR", () => {
  it("is a clear Spanish message", () => {
    expect(UNAPPROVED_CHECKLIST_TEMPLATE_ERROR).toContain("aprobada");
  });
});
