import 'dotenv/config';
import { prisma } from '../src/lib/prisma';

async function main() {
  console.log('users:', await prisma.user.count());
}
main();
