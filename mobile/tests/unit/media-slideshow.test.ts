import { describe, expect, it } from "vitest";
import {
  buildSlideshowItemsFromUrls,
  clampSlideshowIndex,
  openMediaSlideshow,
  slideshowCounterLabel,
  stepSlideshowIndex,
} from "../../lib/media-slideshow";

describe("media slideshow", () => {
  it("clamps and wraps indices", () => {
    expect(clampSlideshowIndex(-1, 3)).toBe(0);
    expect(clampSlideshowIndex(9, 3)).toBe(2);
    expect(stepSlideshowIndex(0, -1, 3)).toBe(2);
    expect(stepSlideshowIndex(2, 1, 3)).toBe(0);
  });

  it("opens at a valid index or returns null", () => {
    expect(openMediaSlideshow([], 0)).toBeNull();
    expect(openMediaSlideshow([{ uri: "a", title: "A" }], 5)).toEqual({
      items: [{ uri: "a", title: "A" }],
      index: 0,
    });
  });

  it("builds labeled items and counter", () => {
    expect(buildSlideshowItemsFromUrls(["u1", "u2"], "Evidencia")).toEqual([
      { uri: "u1", title: "Evidencia (1)" },
      { uri: "u2", title: "Evidencia (2)" },
    ]);
    expect(slideshowCounterLabel(0, 3)).toBe("1 / 3");
  });
});
