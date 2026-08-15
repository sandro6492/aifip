import type { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { getServerSession } from 'next-auth';
import { prisma } from './prisma';

/**
 * NextAuth configuration.
 * Real accounts with bcrypt password hashes; JWT sessions so socket auth stays stateless.
 */
export const authOptions: NextAuthOptions = {
  session: { strategy: 'jwt', maxAge: 30 * 24 * 60 * 60 },
  pages: { signIn: '/login', error: '/login' },
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'text' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials.password) return null;

        const user = await prisma.user.findFirst({
          where: {
            OR: [
              { email: credentials.email.toLowerCase().trim() },
              { username: credentials.email.trim() },
            ],
          },
        });
        if (!user?.passwordHash) return null;
        if (user.banned) throw new Error('Account banned');

        const valid = await bcrypt.compare(credentials.password, user.passwordHash);
        if (!valid) return null;

        await prisma.user.update({
          where: { id: user.id },
          data: { lastSeenAt: new Date() },
        });

        return {
          id: user.id,
          email: user.email,
          name: user.username,
          image: user.image,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) token.uid = user.id;
      if (token.uid) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.uid as string },
          select: { role: true, banned: true, username: true, level: true, image: true },
        });
        if (dbUser) {
          token.role = dbUser.role;
          token.banned = dbUser.banned;
          token.username = dbUser.username;
          token.level = dbUser.level;
          token.picture = dbUser.image;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.uid as string;
        session.user.role = token.role as string;
        session.user.username = token.username as string;
        session.user.level = token.level as number;
        session.user.banned = token.banned as boolean;
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET,
};

/** Server-side session helper. */
export function auth() {
  return getServerSession(authOptions);
}

/** Throws-style helper for API routes that require a signed-in, non-banned user. */
export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) return null;
  if (session.user.banned) return null;
  return session.user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (!user || user.role !== 'ADMIN') return null;
  return user;
}

export function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}
