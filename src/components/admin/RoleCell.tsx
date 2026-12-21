"use client";

import type { DefaultCellComponentProps } from "payload";

export function RoleCell({ cellData }: DefaultCellComponentProps) {
  const isAdmin = cellData === "admin";
  return (
    <span className={`cf-role-badge ${isAdmin ? "cf-role-badge--admin" : "cf-role-badge--editor"}`}>
      {isAdmin ? "Admin" : "Editor"}
    </span>
  );
}
