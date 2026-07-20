import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const catBContains = await prisma.question.findMany({
    where: { active: true, categories: { contains: 'B' } },
    select: { id: true, categories: true }
  });

  const catBExact = catBContains.filter((q) => {
    const list = q.categories.split(',').map((c) => c.trim().toUpperCase());
    return list.includes('B');
  });

  console.log(`Prisma 'contains: B' returned: ${catBContains.length} questions.`);
  console.log(`Actual exact category 'B' questions: ${catBExact.length} questions.`);
  console.log(`Difference (false positives matched by LIKE '%B%'): ${catBContains.length - catBExact.length}`);
}

main().finally(() => prisma.$disconnect());
