import { getPrisma } from "../../config/prisma.js";
import type { ListQueryInput } from "../../database/database.schemas.js";
import { emptyUuid, type SchoolScope } from "../../utils/school-scope.js";

export const teachersService = {
  listTeachers: async (
    { limit, offset }: ListQueryInput,
    scope: SchoolScope,
    auth?: { userId: string; role: string },
  ) => {
    const prisma = await getPrisma();
    const isTeacher = auth?.role === "Teacher" || auth?.role === "PersonalTeacher";

    return prisma.teacher.findMany({
      orderBy: [{ fullName: "asc" }],
      skip: offset,
      take: limit,
      where: scope.schoolId
        ? {
            schoolId: scope.schoolId,
            ...(isTeacher && auth?.userId ? { userId: auth.userId } : {}),
          }
        : {
            schoolId: null,
            userId: scope.ownerId ?? emptyUuid,
          },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            role: true,
            isActive: true,
          },
        },
      },
    });
  },
};
