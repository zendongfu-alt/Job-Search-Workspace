import type { MaterialWorkspace } from "@/types";

export const materialWorkspaceMeta: Record<
  MaterialWorkspace,
  {
    label: string;
    shortLabel: string;
    description: string;
  }
> = {
  cover_letter: {
    label: "Cover Letter",
    shortLabel: "Cover Letter",
    description:
      "Reserved for high-value roles where a short, role-specific narrative should improve the application package.",
  },
  form_prep: {
    label: "Form Prep",
    shortLabel: "Form Prep",
    description:
      "Prepare reusable field answers and copy blocks before opening the application form. No auto-fill or auto-submit.",
  },
  outreach: {
    label: "Outreach",
    shortLabel: "Outreach",
    description:
      "Prepare a role-specific recruiter or hiring-manager message that stays grounded in the role and your actual experience.",
  },
};

export function getMaterialWorkspaceLabel(workspace: MaterialWorkspace) {
  return materialWorkspaceMeta[workspace].label;
}

export function toMaterialWorkspaceSlug(workspace: MaterialWorkspace) {
  return workspace.replaceAll("_", "-");
}

export function fromMaterialWorkspaceSlug(slug: string): MaterialWorkspace | null {
  if (slug === "cover-letter") return "cover_letter";
  if (slug === "form-prep") return "form_prep";
  if (slug === "outreach") return "outreach";
  return null;
}
