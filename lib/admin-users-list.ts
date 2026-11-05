/**
 * Client-side filter + pagination helpers for the admin users list.
 */

import { normalizeAssigneeSearch } from "@/lib/assignee-search";

export const ADMIN_USERS_PAGE_SIZE = 15;

export type AdminUserListItem = {
  id: string;
  name: string;
  username?: string;
};

/** Match users by display name (and username when present). Empty query → all. */
export function filterAdminUsersByName<T extends AdminUserListItem>(
  users: readonly T[],
  query: string
): T[] {
  const needle = normalizeAssigneeSearch(query);
  if (!needle) return [...users];
  return users.filter((user) => {
    if (normalizeAssigneeSearch(user.name).includes(needle)) return true;
    if (user.username && normalizeAssigneeSearch(user.username).includes(needle)) {
      return true;
    }
    return false;
  });
}

export function adminUsersTotalPages(
  totalItems: number,
  pageSize: number = ADMIN_USERS_PAGE_SIZE
): number {
  if (totalItems <= 0 || pageSize <= 0) return 1;
  return Math.max(1, Math.ceil(totalItems / pageSize));
}

export function clampAdminUsersPage(
  page: number,
  totalPages: number
): number {
  if (!Number.isFinite(page) || page < 1) return 1;
  if (page > totalPages) return totalPages;
  return Math.floor(page);
}

/** 1-based page slice. */
export function paginateAdminUsers<T>(
  users: readonly T[],
  page: number,
  pageSize: number = ADMIN_USERS_PAGE_SIZE
): T[] {
  const totalPages = adminUsersTotalPages(users.length, pageSize);
  const safePage = clampAdminUsersPage(page, totalPages);
  const start = (safePage - 1) * pageSize;
  return users.slice(start, start + pageSize);
}

export function filterAndPaginateAdminUsers<T extends AdminUserListItem>(
  users: readonly T[],
  query: string,
  page: number,
  pageSize: number = ADMIN_USERS_PAGE_SIZE
): { items: T[]; filteredTotal: number; page: number; totalPages: number } {
  const filtered = filterAdminUsersByName(users, query);
  const totalPages = adminUsersTotalPages(filtered.length, pageSize);
  const safePage = clampAdminUsersPage(page, totalPages);
  return {
    items: paginateAdminUsers(filtered, safePage, pageSize),
    filteredTotal: filtered.length,
    page: safePage,
    totalPages,
  };
}
