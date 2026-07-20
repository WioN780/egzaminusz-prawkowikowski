import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const topics = await prisma.question.groupBy({
    by: ['topic'],
    where: { active: true, categories: { contains: 'B' } },
    _count: true,
  });

  console.log('--- UNIQUE TOPICS IN DB FOR CATEGORY B ---');
  for (const t of topics) {
    console.log(`Topic slug: "${t.topic}" -> Question count: ${t._count}`);
  }
}

main().finally(() => prisma.$disconnect());
