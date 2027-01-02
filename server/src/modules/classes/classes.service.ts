import { getPrisma } from "../../config/prisma.js";
import type {
  ClassCreateInput,
  ClassUpdateInput,
  ListQueryInput,
} from "../../database/database.schemas.js";
import { ApiError } from "../../utils/api-error.js";
import type { SchoolScope } from "../../utils/school-scope.js";
import {
  assertSameWorkspace,
  createWorkspaceWhere,
  requireWorkspaceWriteAccess,
} from "../../utils/school-scope.js";

export const classesService = {
  listClasses: async (
    { limit, offset }: ListQueryInput,
    scope: SchoolScope,
    auth?: { userId: string; role: string },
  ) => {
    const prisma = await getPrisma();
    const isTeacher = auth?.role === "Teacher" || auth?.role === "PersonalTeacher";

    return prisma.class.findMany({
      orderBy: [{ academicYear: "desc" }, { name: "asc" }, { section: "asc" }],
      skip: offset,
      take: limit,
      where: {
        ...createWorkspaceWhere(scope),
        ...(isTeacher && auth?.userId
          ? {
              OR: [
                { classTeacher: { userId: auth.userId } },
                { schedules: { some: { teacher: { userId: auth.userId } } } },
                { teacherAssignments: { some: { teacher: { userId: auth.userId } } } },
              ],
            }
          : {}),
      },
    });
  },

  createClass: async ({
    actorId,
    input,
    scope,
  }: {
    actorId: string;
    input: ClassCreateInput;
    scope: SchoolScope;
  }) => {
    const prisma = await getPrisma();

    await requireWorkspaceWriteAccess({
      schoolId: scope.schoolId,
      userId: actorId,
    });

    const dup = await prisma.class.findFirst({
      where: {
        ...createWorkspaceWhere(scope),
        name: input.name,
        section: input.section,
        academicYear: input.academicYear,
      },
      select: { id: true },
    });
    if (dup) {
      throw new ApiError(
        409,
        "DUPLICATE_CLASS",
        `Class "${input.name}${input.section ? `-${input.section}` : ""}" for "${input.academicYear}" already exists.`,
      );
    }

    return prisma.class.create({
      data: {
        academicYear: input.academicYear,
        name: input.name,
        ownerId: scope.schoolId ? null : actorId,
        schoolId: scope.schoolId,
        section: input.section,
        stream: input.stream ?? null,
        subStream: input.subStream ?? null,
        classTeacherId: input.classTeacherId ?? null,
        gamesDayOfWeek: input.gamesDayOfWeek ?? null,
        gamesPeriodNumber: input.gamesPeriodNumber ?? null,
        gamesPeriodCount: input.gamesPeriodCount ?? 1,
      },
    });
  },

  updateClass: async ({
    actorId,
    classId,
    input,
    scope,
  }: {
    actorId: string;
    classId: string;
    input: ClassUpdateInput;
    scope: SchoolScope;
  }) => {
    const prisma = await getPrisma();
    const schoolClass = await prisma.class.findUnique({
      where: {
        id: classId,
      },
    });

    if (!schoolClass) {
      throw new ApiError(404, "CLASS_NOT_FOUND", "Class was not found.");
    }

    assertSameWorkspace(schoolClass, scope);
    await requireWorkspaceWriteAccess({
      schoolId: scope.schoolId,
      userId: actorId,
    });

    return prisma.class.update({
      data: {
        academicYear: input.academicYear,
        name: input.name,
        section: input.section,
        stream: input.stream,
        subStream: input.subStream,
        classTeacherId: input.classTeacherId,
        gamesDayOfWeek: input.gamesDayOfWeek,
        gamesPeriodNumber: input.gamesPeriodNumber,
        gamesPeriodCount: input.gamesPeriodCount ?? undefined,
      },
      where: {
        id: classId,
      },
    });
  },

  deleteClass: async ({
    actorId,
    classId,
    scope,
  }: {
    actorId: string;
    classId: string;
    scope: SchoolScope;
  }) => {
    const prisma = await getPrisma();
    const schoolClass = await prisma.class.findUnique({
      where: {
        id: classId,
      },
    });

    if (!schoolClass) {
      throw new ApiError(404, "CLASS_NOT_FOUND", "Class was not found.");
    }

    assertSameWorkspace(schoolClass, scope);
    await requireWorkspaceWriteAccess({
      schoolId: scope.schoolId,
      userId: actorId,
    });

    await prisma.class.delete({
      where: {
        id: classId,
      },
    });

    return { success: true as const };
  },
};
