import {
  CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { CookieOptions, Request, Response } from 'express';
import { PrismaService } from '../../database/prisma.service';
import { readCookie } from '../auth/auth-cookies';

/**
 * DP Maker creator sessions — completely separate from staff/client logins:
 * own cookie, own signing secret, own `purpose` claim and own table. A DP
 * token can never be used as an RMS session (different cookie + secret, and
 * its subject isn't a row in `users`).
 */
const isProd = process.env.NODE_ENV === 'production' || !!process.env.VERCEL;
export const DP_COOKIE = isProd ? '__Host-easyland_dp' : 'easyland_dp';
const SESSION_DAYS = 30;
const PURPOSE = 'dp-creator';

export function dpSecret(): string {
  const explicit = process.env.DP_JWT_SECRET;
  if (explicit) return explicit;
  const base = process.env.JWT_SECRET;
  if (!base) throw new Error('JWT_SECRET is not configured');
  return `${base}::dp-creator`;
}

const cookieOptions = (): CookieOptions => ({ httpOnly: true, secure: isProd, sameSite: 'lax', path: '/' });

export async function setDpSession(res: Response, jwt: JwtService, creatorId: string) {
  const token = await jwt.signAsync(
    { sub: creatorId, purpose: PURPOSE },
    { secret: dpSecret(), expiresIn: `${SESSION_DAYS}d` },
  );
  res.cookie(DP_COOKIE, token, { ...cookieOptions(), maxAge: SESSION_DAYS * 86_400_000 });
}

export function clearDpSession(res: Response) {
  res.clearCookie(DP_COOKIE, cookieOptions());
}

export interface DpCreatorRequest extends Request {
  dpCreator?: { id: string; name: string; email: string };
}

@Injectable()
export class DpCreatorGuard implements CanActivate {
  constructor(private readonly jwt: JwtService, private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<DpCreatorRequest>();
    const token = readCookie(req, DP_COOKIE);
    if (!token) throw new UnauthorizedException('Please log in to continue');
    let payload: { sub?: string; purpose?: string };
    try {
      payload = await this.jwt.verifyAsync(token, { secret: dpSecret() });
    } catch {
      throw new UnauthorizedException('Your session has expired — please log in again');
    }
    if (payload.purpose !== PURPOSE || !payload.sub) throw new UnauthorizedException('Please log in to continue');
    const creator = await this.prisma.dpCreator.findUnique({
      where: { id: payload.sub },
      select: { id: true, name: true, email: true, isBlocked: true },
    });
    if (!creator) throw new UnauthorizedException('Please log in to continue');
    if (creator.isBlocked) throw new ForbiddenException('This account has been suspended');
    req.dpCreator = { id: creator.id, name: creator.name, email: creator.email };
    return true;
  }
}
