/**
 * Multi-image slideshow helpers for work-order comments and checklist photo fields.
 */

export type MediaSlideshowItem = {
  src: string;
  alt: string;
};

export type MediaSlideshowState = {
  items: MediaSlideshowItem[];
  index: number;
};

export function clampSlideshowIndex(index: number, length: number): number {
  if (length <= 0) return 0;
  if (index < 0) return 0;
  if (index >= length) return length - 1;
  return index;
}

export function stepSlideshowIndex(
  index: number,
  delta: number,
  length: number
): number {
  if (length <= 0) return 0;
  const next = index + delta;
  if (next < 0) return length - 1;
  if (next >= length) return 0;
  return next;
}

export function openMediaSlideshow(
  items: MediaSlideshowItem[],
  index: number
): MediaSlideshowState | null {
  if (items.length === 0) return null;
  return {
    items,
    index: clampSlideshowIndex(index, items.length),
  };
}

export function slideshowCounterLabel(index: number, length: number): string {
  if (length <= 0) return "";
  return `${clampSlideshowIndex(index, length) + 1} / ${length}`;
}

export function buildSlideshowItemsFromUrls(
  urls: readonly string[],
  alt: string
): MediaSlideshowItem[] {
  return urls
    .map((src) => src.trim())
    .filter(Boolean)
    .map((src, i) => ({
      src,
      alt: urls.length > 1 ? `${alt} (${i + 1})` : alt,
    }));
}
