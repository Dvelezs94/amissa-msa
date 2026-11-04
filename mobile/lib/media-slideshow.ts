/**
 * Multi-image slideshow helpers for the mobile work-order detail viewer.
 */

export type MediaSlideshowItem = {
  uri: string;
  title: string;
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
  title: string
): MediaSlideshowItem[] {
  return urls
    .map((uri) => uri.trim())
    .filter(Boolean)
    .map((uri, i) => ({
      uri,
      title: urls.length > 1 ? `${title} (${i + 1})` : title,
    }));
}
