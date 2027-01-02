import { getPrisma } from "../../config/prisma.js";
import type {
  ListQueryInput,
  SubjectCreateInput,
  SubjectUpdateInput,
} from "../../database/database.schemas.js";
import type { SchoolScope } from "../../utils/school-scope.js";
import {
  assertSameWorkspace,
  createWorkspaceWhere,
  requireWorkspaceWriteAccess,
} from "../../utils/school-scope.js";
import { ApiError } from "../../utils/api-error.js";

export const subjectsService = {
  listSubjects: async ({ limit, offset }: ListQueryInput, scope: SchoolScope) => {
    const prisma = await getPrisma();

    return prisma.subject.findMany({
      orderBy: [{ name: "asc" }],
      skip: offset,
      take: limit,
      where: createWorkspaceWhere(scope),
    });
  },

  createSubject: async ({
    actorId,
    input,
    scope,
  }: {
    actorId: string;
    input: SubjectCreateInput;
    scope: SchoolScope;
  }) => {
    const prisma = await getPrisma();

    await requireWorkspaceWriteAccess({
      schoolId: scope.schoolId,
      userId: actorId,
    });

    const dup = await prisma.subject.findFirst({
      where: {
        ...createWorkspaceWhere(scope),
        OR: [{ name: input.name }, { shortCode: input.shortCode }],
      },
      select: { id: true, name: true, shortCode: true },
    });
    if (dup) {
      throw new ApiError(
        409,
        "DUPLICATE_SUBJECT",
        `Subject "${dup.name}" (${dup.shortCode}) already exists in this workspace.`,
      );
    }

    return prisma.subject.create({
      data: {
        category: input.category,
        color: input.color,
        maxConcurrentClasses: input.maxConcurrentClasses,
        name: input.name,
        ownerId: scope.schoolId ? null : actorId,
        schoolId: scope.schoolId,
        shortCode: input.shortCode,
      },
    });
  },

  updateSubject: async ({
    actorId,
    input,
    scope,
    subjectId,
  }: {
    actorId: string;
    input: SubjectUpdateInput;
    scope: SchoolScope;
    subjectId: string;
  }) => {
    const prisma = await getPrisma();
    const subject = await prisma.subject.findUnique({
      where: {
        id: subjectId,
      },
    });

    if (!subject) {
      throw new ApiError(404, "SUBJECT_NOT_FOUND", "Subject was not found.");
    }

    assertSameWorkspace(subject, scope);
    await requireWorkspaceWriteAccess({
      schoolId: scope.schoolId,
      userId: actorId,
    });

    return prisma.subject.update({
      data: {
        category: input.category,
        color: input.color,
        maxConcurrentClasses: input.maxConcurrentClasses,
        name: input.name,
        shortCode: input.shortCode,
      },
      where: {
        id: subjectId,
      },
    });
  },

  deleteSubject: async ({
    actorId,
    scope,
    subjectId,
  }: {
    actorId: string;
    scope: SchoolScope;
    subjectId: string;
  }) => {
    const prisma = await getPrisma();
    const subject = await prisma.subject.findUnique({
      where: {
        id: subjectId,
      },
    });

    if (!subject) {
      throw new ApiError(404, "SUBJECT_NOT_FOUND", "Subject was not found.");
    }

    assertSameWorkspace(subject, scope);
    await requireWorkspaceWriteAccess({
      schoolId: scope.schoolId,
      userId: actorId,
    });

    await prisma.subject.delete({
      where: {
        id: subjectId,
      },
    });

    return { success: true as const };
  },
};
