import "server-only";

import {
  FEED_ORDER_BY,
  feedListWhere,
  type FeedCursor,
  type FeedProjectRecord,
  type ProjectsFeedDeps,
} from "@/lib/admin/projects-feed";
import type { ProjectIntakeEmailDetails } from "@/lib/email/templates/project-created-content";
import { getPrisma } from "@/lib/prisma";

const feedInclude = {
  serviceType: { select: { name: true } },
  fileAssets: {
    orderBy: { createdAt: "asc" as const },
    select: {
      originalName: true,
      sizeBytes: true,
      mimeType: true,
      createdAt: true,
    },
  },
} as const;

type FeedRow = {
  id: string;
  fullName: string;
  businessName: string | null;
  phone: string;
  contactEmail: string;
  preferredContactMethod: string;
  projectType: string;
  serviceTypeId: string | null;
  serviceType: { name: string } | null;
  deadline: Date | null;
  notes: string | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
  fileAssets: FeedProjectRecord["fileAssets"];
};

function toFeedRecord(row: FeedRow): FeedProjectRecord {
  return row;
}

export async function listProjectIntakeFileNames(
  projectId: string,
): Promise<{ filename: string }[]> {
  const rows = await getPrisma().fileAsset.findMany({
    where: { projectId },
    orderBy: { createdAt: "asc" },
    select: { originalName: true },
  });
  return rows.map((row) => ({ filename: row.originalName }));
}

/** Used when an older outbox row has no intake snapshot. Does not throw if the project is gone. */
export async function loadProjectIntakeForEmail(
  projectId: string,
): Promise<ProjectIntakeEmailDetails | null> {
  const project = await getPrisma().project.findUnique({
    where: { id: projectId },
    select: {
      fullName: true,
      businessName: true,
      contactEmail: true,
      phone: true,
      preferredContactMethod: true,
      projectType: true,
      deadline: true,
      notes: true,
      serviceType: { select: { name: true } },
      fileAssets: {
        orderBy: { createdAt: "asc" },
        select: { originalName: true },
      },
    },
  });
  if (!project) return null;
  return {
    fullName: project.fullName,
    businessName: project.businessName,
    contactEmail: project.contactEmail,
    phone: project.phone,
    preferredContactMethod: project.preferredContactMethod,
    projectType: project.projectType,
    serviceTypeName: project.serviceType?.name ?? null,
    deadline: project.deadline ? project.deadline.toISOString() : null,
    notes: project.notes,
    files: project.fileAssets.map((file) => ({ filename: file.originalName })),
  };
}

export const projectsFeedDeps: ProjectsFeedDeps = {
  async listProjects(args: { since: Date; limit: number; cursor: FeedCursor | null }) {
    const rows = await getPrisma().project.findMany({
      where: feedListWhere(args),
      orderBy: [...FEED_ORDER_BY],
      take: Math.max(1, Math.min(args.limit, 101)),
      include: feedInclude,
    });
    return rows.map((row) => toFeedRecord(row));
  },
  async getProject(id: string) {
    const row = await getPrisma().project.findUnique({
      where: { id },
      include: feedInclude,
    });
    return row ? toFeedRecord(row) : null;
  },
};
