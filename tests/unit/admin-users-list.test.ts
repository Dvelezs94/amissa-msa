import { describe, expect, it } from "vitest";
import {
  ADMIN_USERS_PAGE_SIZE,
  adminUsersTotalPages,
  clampAdminUsersPage,
  filterAdminUsersByName,
  filterAndPaginateAdminUsers,
  paginateAdminUsers,
} from "../../lib/admin-users-list";

const users = [
  { id: "1", name: "Ana López", username: "ana" },
  { id: "2", name: "Bruno Díaz", username: "bruno" },
  { id: "3", name: "Carla Méndez", username: "carla" },
  ...Array.from({ length: 20 }, (_, i) => ({
    id: `extra-${i}`,
    name: `Usuario ${String(i + 1).padStart(2, "0")}`,
    username: `u${i + 1}`,
  })),
];

describe("filterAdminUsersByName", () => {
  it("returns all when query is blank", () => {
    expect(filterAdminUsersByName(users, "  ")).toHaveLength(users.length);
  });

  it("matches name ignoring accents and case", () => {
    expect(filterAdminUsersByName(users, "lopez").map((u) => u.id)).toEqual(["1"]);
    expect(filterAdminUsersByName(users, "MÉNDEZ").map((u) => u.id)).toEqual(["3"]);
  });

  it("also matches username", () => {
    expect(filterAdminUsersByName(users, "bruno").map((u) => u.id)).toEqual(["2"]);
  });
});

describe("paginateAdminUsers", () => {
  it("uses 15 per page by default", () => {
    expect(ADMIN_USERS_PAGE_SIZE).toBe(15);
    expect(paginateAdminUsers(users, 1)).toHaveLength(15);
    expect(paginateAdminUsers(users, 2)).toHaveLength(users.length - 15);
  });

  it("clamps page and total pages", () => {
    expect(adminUsersTotalPages(0)).toBe(1);
    expect(adminUsersTotalPages(15)).toBe(1);
    expect(adminUsersTotalPages(16)).toBe(2);
    expect(clampAdminUsersPage(0, 3)).toBe(1);
    expect(clampAdminUsersPage(9, 2)).toBe(2);
  });
});

describe("filterAndPaginateAdminUsers", () => {
  it("filters then paginates", () => {
    const result = filterAndPaginateAdminUsers(users, "usuario", 1);
    expect(result.filteredTotal).toBe(20);
    expect(result.totalPages).toBe(2);
    expect(result.items).toHaveLength(15);
    const page2 = filterAndPaginateAdminUsers(users, "usuario", 2);
    expect(page2.items).toHaveLength(5);
    expect(page2.page).toBe(2);
  });

  it("resets oversized page to last", () => {
    const result = filterAndPaginateAdminUsers(users, "ana", 99);
    expect(result.page).toBe(1);
    expect(result.items.map((u) => u.id)).toEqual(["1"]);
  });
});
