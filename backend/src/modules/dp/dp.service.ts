import {
  BadRequestException, ConflictException, ForbiddenException, Injectable, Logger,
  NotFoundException, UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { PrismaService } from '../../database/prisma.service';
import { MailService } from '../../common/services/mail.service';
import { UploadService } from '../upload/upload.service';
import { DP_FONTS, RESERVED_SLUGS } from './dp.constants';
import {
  DpBannerDto, DpLoginDto, DpParticipantDto, DpResetPasswordDto, DpSignupDto, DpUploadTokenDto,
} from './dto/dp.dto';

const SLUG_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const PUBLIC_BANNER_SELECT = {
  id: true, slug: true, title: true, description: true, category: true, imageUrl: true,
  width: true, height: true, layout: true, views: true, uses: true, createdAt: true,
  creator: { select: { name: true } },
} satisfies Prisma.DpBannerSelect;

const clamp = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

/** Only accept known keys and sane ranges — the layout is rendered in visitors' browsers. */
export function sanitizeLayout(raw: Record<string, any>) {
  const p = raw?.photo ?? {};
  const n = raw?.name ?? {};
  const color = typeof n.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(n.color) ? n.color : '#ffffff';
  return {
    photo: {
      x: clamp(p.x, 0, 1, 0.5),
      y: clamp(p.y, 0, 1, 0.4),
      size: clamp(p.size, 0.05, 1, 0.35),
      shape: p.shape === 'square' ? 'square' : 'circle',
      behind: p.behind === true,
    },
    name: {
      x: clamp(n.x, 0, 1, 0.5),
      y: clamp(n.y, 0, 1, 0.8),
      size: clamp(n.size, 0.015, 0.2, 0.05),
      color,
      font: (DP_FONTS as readonly string[]).includes(n.font) ? n.font : 'montserrat',
      bold: n.bold !== false,
      align: ['left', 'center', 'right'].includes(n.align) ? n.align : 'center',
      uppercase: n.uppercase === true,
    },
  };
}

@Injectable()
export class DpService {
  private readonly logger = new Logger(DpService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly uploads: UploadService,
  ) {}

  // ─── Creator accounts ──────────────────────────────────────────────────────

  private publicCreator(c: { id: string; name: string; email: string; phone: string | null }) {
    return { id: c.id, name: c.name, email: c.email, phone: c.phone };
  }

  async signup(dto: DpSignupDto) {
    const existing = await this.prisma.dpCreator.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('An account with this email already exists — log in instead');
    const creator = await this.prisma.dpCreator.create({
      data: {
        name: dto.name,
        email: dto.email,
        phone: dto.phone || null,
        passwordHash: await bcrypt.hash(dto.password, 12),
        lastLoginAt: new Date(),
      },
    });
    return this.publicCreator(creator);
  }

  async login(dto: DpLoginDto) {
    const creator = await this.prisma.dpCreator.findUnique({ where: { email: dto.email } });
    const ok = creator ? await bcrypt.compare(dto.password, creator.passwordHash) : false;
    if (!creator || !ok) throw new UnauthorizedException('Incorrect email or password');
    if (creator.isBlocked) throw new ForbiddenException('This account has been suspended');
    await this.prisma.dpCreator.update({ where: { id: creator.id }, data: { lastLoginAt: new Date() } });
    return this.publicCreator(creator);
  }

  async me(id: string) {
    const creator = await this.prisma.dpCreator.findUnique({ where: { id } });
    if (!creator) throw new UnauthorizedException('Please log in to continue');
    return this.publicCreator(creator);
  }

  async forgotPassword(email: string, siteOrigin: string) {
    const generic = { message: 'If an account with that email exists, a reset link has been sent.' };
    const creator = await this.prisma.dpCreator.findUnique({ where: { email } });
    if (!creator || creator.isBlocked) return generic;
    const raw = crypto.randomBytes(32).toString('hex');
    await this.prisma.dpCreator.update({
      where: { id: creator.id },
      data: {
        resetTokenHash: crypto.createHash('sha256').update(raw).digest('hex'),
        resetTokenExpires: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    const url = `${siteOrigin}/dp/reset-password?token=${raw}`;
    this.mail.sendPasswordResetEmail(creator.email, url, 'DP Maker').catch((err) =>
      this.logger.error(`DP reset email failed: ${err.message}`),
    );
    return generic;
  }

  async resetPassword(dto: DpResetPasswordDto) {
    const hash = crypto.createHash('sha256').update(dto.token).digest('hex');
    const creator = await this.prisma.dpCreator.findFirst({
      where: { resetTokenHash: hash, resetTokenExpires: { gt: new Date() } },
    });
    if (!creator) throw new BadRequestException('This reset link is invalid or has expired');
    await this.prisma.dpCreator.update({
      where: { id: creator.id },
      data: { passwordHash: await bcrypt.hash(dto.password, 12), resetTokenHash: null, resetTokenExpires: null },
    });
    return { message: 'Password updated — you can log in now.' };
  }

  // ─── Public banners ────────────────────────────────────────────────────────

  private readonly visible = { isPublished: true, isHidden: false, creator: { isBlocked: false } } satisfies Prisma.DpBannerWhereInput;

  async listPublic(q: { search?: string; sort?: string; category?: string; page?: number; limit?: number }) {
    const page = Math.max(1, Number(q.page) || 1);
    const limit = Math.min(48, Math.max(1, Number(q.limit) || 24));
    const where: Prisma.DpBannerWhereInput = { ...this.visible };
    if (q.category) where.category = q.category;
    if (q.search?.trim()) {
      where.OR = [
        { title: { contains: q.search.trim(), mode: 'insensitive' } },
        { description: { contains: q.search.trim(), mode: 'insensitive' } },
      ];
    }
    const orderBy: Prisma.DpBannerOrderByWithRelationInput[] =
      q.sort === 'trending' ? [{ uses: 'desc' }, { views: 'desc' }, { createdAt: 'desc' }] : [{ createdAt: 'desc' }];
    const [items, total] = await Promise.all([
      this.prisma.dpBanner.findMany({ where, orderBy, skip: (page - 1) * limit, take: limit, select: PUBLIC_BANNER_SELECT }),
      this.prisma.dpBanner.count({ where }),
    ]);
    return { items, total, page, totalPages: Math.ceil(total / limit) };
  }

  async getBySlug(slug: string, countView = true) {
    const banner = await this.prisma.dpBanner.findFirst({
      where: { slug: slug.toLowerCase(), ...this.visible },
      select: PUBLIC_BANNER_SELECT,
    });
    if (!banner) throw new NotFoundException('This DP banner does not exist or is no longer available');
    if (countView) {
      this.prisma.dpBanner
        .update({ where: { id: banner.id }, data: { views: { increment: 1 } } })
        .catch(() => undefined);
    }
    return banner;
  }

  async addParticipant(slug: string, dto: DpParticipantDto) {
    const banner = await this.prisma.dpBanner.findFirst({
      where: { slug: slug.toLowerCase(), ...this.visible },
      select: { id: true, title: true },
    });
    if (!banner) throw new NotFoundException('This DP banner is no longer available');
    await this.prisma.$transaction([
      this.prisma.dpParticipant.create({
        data: {
          bannerId: banner.id,
          bannerTitle: banner.title,
          name: dto.name,
          phone: dto.phone,
          email: dto.email,
          marketingConsent: dto.marketingConsent === true,
        },
      }),
      this.prisma.dpBanner.update({ where: { id: banner.id }, data: { uses: { increment: 1 } } }),
    ]);
    return { ok: true };
  }

  // ─── Creator's own banners ─────────────────────────────────────────────────

  listMine(creatorId: string) {
    return this.prisma.dpBanner.findMany({
      where: { creatorId },
      orderBy: { createdAt: 'desc' },
      select: { ...PUBLIC_BANNER_SELECT, isPublished: true, isHidden: true },
    });
  }

  async getMine(creatorId: string, id: string) {
    const banner = await this.prisma.dpBanner.findFirst({
      where: { id, creatorId },
      select: { ...PUBLIC_BANNER_SELECT, isPublished: true, isHidden: true },
    });
    if (!banner) throw new NotFoundException('Banner not found');
    return banner;
  }

  private assertOwnImage(url: string) {
    // Only images uploaded through our own DP upload flow can be used.
    const ok = /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/dp\/[A-Za-z0-9._-]+$/.test(url);
    if (!ok) throw new BadRequestException('Upload the banner image again');
  }

  private async uniqueSlug(wanted: string | undefined, excludeId?: string): Promise<string> {
    if (wanted) {
      if (RESERVED_SLUGS.has(wanted)) throw new ConflictException('That link is reserved — try another');
      const taken = await this.prisma.dpBanner.findUnique({ where: { slug: wanted }, select: { id: true } });
      if (taken && taken.id !== excludeId) throw new ConflictException('That link is already taken — try another');
      return wanted;
    }
    for (let attempt = 0; attempt < 8; attempt++) {
      const bytes = crypto.randomBytes(6);
      const slug = Array.from(bytes, (b) => SLUG_ALPHABET[b % SLUG_ALPHABET.length]).join('');
      const taken = await this.prisma.dpBanner.findUnique({ where: { slug }, select: { id: true } });
      if (!taken) return slug;
    }
    throw new ConflictException('Could not create a link — please try again');
  }

  async createBanner(creatorId: string, dto: DpBannerDto) {
    this.assertOwnImage(dto.imageUrl);
    const slug = await this.uniqueSlug(dto.slug);
    return this.prisma.dpBanner.create({
      data: {
        creatorId,
        slug,
        title: dto.title,
        description: dto.description || null,
        category: dto.category || null,
        imageUrl: dto.imageUrl,
        width: dto.width,
        height: dto.height,
        layout: sanitizeLayout(dto.layout),
        isPublished: dto.isPublished !== false,
      },
      select: { id: true, slug: true },
    });
  }

  async updateBanner(creatorId: string, id: string, dto: DpBannerDto) {
    const banner = await this.prisma.dpBanner.findFirst({ where: { id, creatorId }, select: { id: true, slug: true } });
    if (!banner) throw new NotFoundException('Banner not found');
    this.assertOwnImage(dto.imageUrl);
    const slug = dto.slug && dto.slug !== banner.slug ? await this.uniqueSlug(dto.slug, id) : banner.slug;
    return this.prisma.dpBanner.update({
      where: { id },
      data: {
        slug,
        title: dto.title,
        description: dto.description || null,
        category: dto.category || null,
        imageUrl: dto.imageUrl,
        width: dto.width,
        height: dto.height,
        layout: sanitizeLayout(dto.layout),
        isPublished: dto.isPublished !== false,
      },
      select: { id: true, slug: true },
    });
  }

  async deleteBanner(creatorId: string, id: string) {
    const banner = await this.prisma.dpBanner.findFirst({ where: { id, creatorId }, select: { id: true } });
    if (!banner) throw new NotFoundException('Banner not found');
    // Participants keep their record (bannerId becomes null) — marketing data is not lost.
    await this.prisma.dpBanner.delete({ where: { id } });
    return { ok: true };
  }

  uploadToken(dto: DpUploadTokenDto) {
    return this.uploads.createClientUploadToken({
      folder: 'dp',
      filename: dto.filename,
      contentType: dto.contentType,
      size: dto.size,
    });
  }

  // ─── Easyland admin ────────────────────────────────────────────────────────

  async adminSummary() {
    const [creators, banners, participants, consented] = await Promise.all([
      this.prisma.dpCreator.count(),
      this.prisma.dpBanner.count(),
      this.prisma.dpParticipant.count(),
      this.prisma.dpParticipant.count({ where: { marketingConsent: true } }),
    ]);
    return { creators, banners, participants, consented };
  }

  private participantWhere(q: { search?: string; bannerId?: string; consent?: string }): Prisma.DpParticipantWhereInput {
    const where: Prisma.DpParticipantWhereInput = {};
    if (q.bannerId) where.bannerId = q.bannerId;
    if (q.consent === 'yes') where.marketingConsent = true;
    if (q.search?.trim()) {
      const s = q.search.trim();
      where.OR = [
        { name: { contains: s, mode: 'insensitive' } },
        { email: { contains: s, mode: 'insensitive' } },
        { phone: { contains: s } },
        { bannerTitle: { contains: s, mode: 'insensitive' } },
      ];
    }
    return where;
  }

  async adminParticipants(q: { search?: string; bannerId?: string; consent?: string; page?: number; limit?: number }) {
    const page = Math.max(1, Number(q.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(q.limit) || 50));
    const where = this.participantWhere(q);
    const [items, total] = await Promise.all([
      this.prisma.dpParticipant.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
      this.prisma.dpParticipant.count({ where }),
    ]);
    return { items, total, page, totalPages: Math.ceil(total / limit) };
  }

  async adminParticipantsCsv(q: { search?: string; bannerId?: string; consent?: string }) {
    const rows = await this.prisma.dpParticipant.findMany({
      where: this.participantWhere(q),
      orderBy: { createdAt: 'desc' },
      take: 50_000,
    });
    // Prefix cells that spreadsheets would treat as formulas.
    const cell = (v: unknown) => {
      let s = String(v ?? '');
      if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
      return `"${s.replace(/"/g, '""')}"`;
    };
    const lines = [
      ['Name', 'Phone', 'Email', 'Marketing consent', 'Banner', 'Date'].map(cell).join(','),
      ...rows.map((r) =>
        [r.name, r.phone, r.email, r.marketingConsent ? 'Yes' : 'No', r.bannerTitle, r.createdAt.toISOString()]
          .map(cell)
          .join(','),
      ),
    ];
    return lines.join('\r\n');
  }

  adminBanners(q: { search?: string }) {
    const where: Prisma.DpBannerWhereInput = q.search?.trim()
      ? { title: { contains: q.search.trim(), mode: 'insensitive' } }
      : {};
    return this.prisma.dpBanner.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 500,
      select: {
        ...PUBLIC_BANNER_SELECT,
        isPublished: true,
        isHidden: true,
        creator: { select: { id: true, name: true, email: true, isBlocked: true } },
      },
    });
  }

  async adminSetBannerHidden(id: string, hidden: boolean) {
    await this.prisma.dpBanner.update({ where: { id }, data: { isHidden: hidden } }).catch(() => {
      throw new NotFoundException('Banner not found');
    });
    return { ok: true };
  }

  async adminDeleteBanner(id: string) {
    await this.prisma.dpBanner.delete({ where: { id } }).catch(() => {
      throw new NotFoundException('Banner not found');
    });
    return { ok: true };
  }

  adminCreators() {
    return this.prisma.dpCreator.findMany({
      orderBy: { createdAt: 'desc' },
      take: 1000,
      select: {
        id: true, name: true, email: true, phone: true, isBlocked: true, createdAt: true, lastLoginAt: true,
        _count: { select: { banners: true } },
      },
    });
  }

  async adminSetCreatorBlocked(id: string, blocked: boolean) {
    await this.prisma.dpCreator.update({ where: { id }, data: { isBlocked: blocked } }).catch(() => {
      throw new NotFoundException('Creator not found');
    });
    return { ok: true };
  }
}
