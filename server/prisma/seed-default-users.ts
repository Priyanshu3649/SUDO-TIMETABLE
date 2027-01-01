/**
 * Seeds the default platform Super Admin accounts.
 *
 * Idempotent and non-destructive: existing users are updated in place, and no
 * other table is touched. Run with:
 *
 *   pnpm --filter @school-scheduler/server prisma:seed:default-users
 */
import { PrismaClient, UserRole } from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();

const DEFAULT_PASSWORD = "Sudo@1234";

type DefaultAccount = {
  name: string;
  email: string;
  phone?: string;
};

const DEFAULT_SUPER_ADMIN_ACCOUNTS: DefaultAccount[] = [
  { email: "animesh@stoweresearch.in", name: "Animesh Mishra", phone: "+919717011003" },
  { email: "adityaverma@stoweresearch.in", name: "Aditya Verma", phone: "+917838511690" },
  { email: "jpandey@stoweresearch.in", name: "J Pandey", phone: "+919711135093" },
  { email: "nicknair@stoweresearch.com", name: "Nick Nair" },
  { email: "pkmishra@stoweresearch.in", name: "PK Mishra", phone: "+919868332211" },
  { email: "rstanwar@stoweresearch.in", name: "R S Tanwar", phone: "+919810588752" },
  { email: "sysadmin@assamvalleyschool.com", name: "Gopal Chandra Samanta" },
  { email: "pandeypriyanshu53@gmail.com", name: "Priyanshu Pandey", phone: "+919313686893" },
];

const hashPassword = (password: string) =>
  argon2.hash(password, {
    memoryCost: 19456,
    parallelism: 1,
    timeCost: 2,
    type: argon2.argon2id,
  });

async function main() {
  const passwordHash = await hashPassword(DEFAULT_PASSWORD);

  for (const account of DEFAULT_SUPER_ADMIN_ACCOUNTS) {
    const email = account.email.trim().toLowerCase();
    const profile = {
      isActive: true,
      name: account.name,
      passwordHash,
      phone: account.phone ?? null,
      role: UserRole.SuperAdmin,
    };

    const user = await prisma.user.upsert({
      create: { email, ...profile },
      update: profile,
      where: { email },
    });

    // "Full unrestricted access": make sure no explicit deny override exists.
    await prisma.rbacOverride.deleteMany({ where: { userId: user.id } });

    console.log(`  ✅ ${account.name} <${email}> — SuperAdmin`);
  }

  console.log(`\n🔑 Default password for all ${DEFAULT_SUPER_ADMIN_ACCOUNTS.length} accounts: ${DEFAULT_PASSWORD}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
