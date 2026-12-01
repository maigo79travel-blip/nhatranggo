"use client";

import { useState } from "react";
import { CustomSelect } from "@/components/ui/custom-select";
import { staffSectionKeys, staffSections } from "../../staff-permissions";
import { roleLabels, type Row } from "../api";

export function StaffRoleFields({ row }: { row: Row }) {
  const [role, setRole] = useState(String(row.role || "staff"));
  return (
    <>
      <div className="ad-field">
        <span>Vai trò</span>
        <CustomSelect
          name="role"
          ariaLabel="Vai trò"
          value={role}
          onChange={setRole}
          options={Object.entries(roleLabels).map(([value, label]) => ({
            value,
            label,
          }))}
          buttonClassName="ad-input cursor-pointer"
        />
      </div>
      <fieldset
        className="ad-staff-permissions"
        hidden={role !== "staff"}
        disabled={role !== "staff"}
      >
        <legend>Mục được quản lý</legend>
        <p>Chọn một hoặc nhiều mục cho nhân viên này.</p>
        <div>
          {staffSectionKeys.map((key) => (
            <label key={key}>
              <input
                type="checkbox"
                name="permissions"
                value={key}
                defaultChecked={
                  Array.isArray(row.permissions) &&
                  row.permissions.includes(key)
                }
              />
              {staffSections[key]}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
