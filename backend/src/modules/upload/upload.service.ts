import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { MasterPrismaService } from '../../database/master-prisma.service';
import { TenantPrismaService } from '../../database/tenant-prisma.service';
import { CdnService, ImageOptimizeOpts } from './cdn.service';
import { put, del } from '@vercel/blob';
import { generateClientTokenFromReadWriteToken } from '@vercel/blob/client';
import { v4 as uuidv4 } from 'uuid';
import { extname } from 'path';

interface MulterFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  destination: string;
  filename: string;
  path: string;
  buffer: Buffer;
}

/** Folders that may receive direct browser uploads, and what each accepts. */
const CLIENT_UPLOAD_RULES: Record<string, { types: string[]; maxBytes: number }> = {
  gallery: {
    types: ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime'],
    maxBytes: 200 * 1024 * 1024,
  },
  cms: { types: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'], maxBytes: 25 * 1024 * 1024 },
  properties: { types: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'], maxBytes: 25 * 1024 * 1024 },
  // DP Maker banner frames (PNG for transparent photo windows)
  dp: { types: ['image/jpeg', 'image/png', 'image/webp'], maxBytes: 15 * 1024 * 1024 },
};

const EXT_BY_TYPE: Record<string, string> = {
  'image/jpeg': '.jpg', 'image/png': '.png', 'image/gif': '.gif', 'image/webp': '.webp',
  'video/mp4': '.mp4', 'video/webm': '.webm', 'video/quicktime': '.mov',
};

@Injectable()
export class UploadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly masterPrisma: MasterPrismaService,
    private readonly tenantPrisma: TenantPrismaService,
    private readonly cdn: CdnService,
  ) {}

  private async uploadToBlob(
    file: MulterFile,
    folder: string,
    imgOpts?: ImageOptimizeOpts,
  ): Promise<string> {
    const originalExt = extname(file.originalname);
    let uploadBuffer = file.buffer;
    let uploadMimetype = file.mimetype;
    let ext = originalExt;

    // Optimize images when opts are provided (avatar, property, gallery, cms)
    if (imgOpts && file.mimetype.startsWith('image/')) {
      const result = await this.cdn.optimizeImage(file.buffer, file.mimetype, originalExt, imgOpts);
      uploadBuffer = result.buffer;
      uploadMimetype = result.mimetype;
      ext = result.ext;
    }

    const pathname = `${folder}/${uuidv4()}${ext}`;
    const blob = await put(pathname, uploadBuffer, {
      access: 'public',
      contentType: uploadMimetype,
    });
    return this.cdn.rewriteUrl(blob.url);
  }

  private async deleteFromBlob(url: string): Promise<void> {
    try {
      if (url && url.startsWith('https://')) {
        await del(url);
      }
    } catch (error) {
      console.error('Error deleting blob:', error);
    }
  }

  /**
   * Resolve a user from either the correct tenant DB (via companyId) or the master super_admins table.
   * `companyId` comes from the JWT payload and bypasses the request-scoped PrismaService so that
   * the lookup works even when the backend receives requests on its own domain (no tenant context).
   */
  private async resolveUser(
    userId: string,
    companyId?: string | null,
  ): Promise<{ user: any; isSuperAdmin: boolean; resolvedCompanyId?: string }> {
    // 1. Direct tenant DB lookup when companyId is available (most reliable path)
    if (companyId) {
      try {
        const client = await this.tenantPrisma.getClient(companyId);
        const tenantUser = await client.user.findUnique({ where: { id: userId } });
        if (tenantUser) return { user: tenantUser, isSuperAdmin: false, resolvedCompanyId: companyId };
      } catch { /* fall through */ }
    }

    // 2. Fallback via request-scoped PrismaService (works when tenant context is set correctly)
    const tenantUser = await this.prisma.user.findUnique({ where: { id: userId } }).catch(() => null);
    if (tenantUser) return { user: tenantUser, isSuperAdmin: false };

    // 3. Master super_admins table
    const superAdmin = await this.masterPrisma.superAdmin.findUnique({ where: { id: userId } });
    if (superAdmin) return { user: superAdmin, isSuperAdmin: true };

    throw new NotFoundException('User not found');
  }

  async updateUserAvatar(userId: string, file: MulterFile, companyId?: string | null) {
    const resolved = await this.resolveUser(userId, companyId);
    const { user, isSuperAdmin } = resolved;

    if (user.avatar) {
      await this.deleteFromBlob(user.avatar);
    }

    const avatarUrl = await this.uploadToBlob(file, 'avatars', { maxWidth: 400, maxHeight: 400, quality: 85 });

    if (isSuperAdmin) {
      await this.masterPrisma.superAdmin.update({
        where: { id: userId },
        data: { avatar: avatarUrl },
      });
    } else if (resolved.resolvedCompanyId) {
      const client = await this.tenantPrisma.getClient(resolved.resolvedCompanyId);
      await client.user.update({ where: { id: userId }, data: { avatar: avatarUrl } });
    } else {
      await this.prisma.user.update({ where: { id: userId }, data: { avatar: avatarUrl } });
    }

    return { url: avatarUrl };
  }

  async deleteUserAvatar(userId: string, companyId?: string | null) {
    const resolved = await this.resolveUser(userId, companyId);
    const { user, isSuperAdmin } = resolved;

    if (user.avatar) {
      await this.deleteFromBlob(user.avatar);
    }

    if (isSuperAdmin) {
      return this.masterPrisma.superAdmin.update({
        where: { id: userId },
        data: { avatar: null },
        select: { id: true, email: true, firstName: true, lastName: true, avatar: true },
      });
    }

    if (resolved.resolvedCompanyId) {
      const client = await this.tenantPrisma.getClient(resolved.resolvedCompanyId);
      return client.user.update({
        where: { id: userId },
        data: { avatar: null },
        select: { id: true, email: true, firstName: true, lastName: true, avatar: true, role: true },
      });
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: { avatar: null },
      select: { id: true, email: true, firstName: true, lastName: true, avatar: true, role: true },
    });
  }

  async uploadPropertyImages(files: MulterFile[]): Promise<string[]> {
    const opts: ImageOptimizeOpts = { maxWidth: 1920, maxHeight: 1080, quality: 80 };
    const urls = await Promise.all(
      files.map((file) => this.uploadToBlob(file, 'properties', opts)),
    );
    return urls;
  }

  async deletePropertyImage(url: string): Promise<void> {
    await this.deleteFromBlob(url);
  }

  async uploadGalleryFiles(files: MulterFile[]): Promise<string[]> {
    const opts: ImageOptimizeOpts = { maxWidth: 1920, maxHeight: 1080, quality: 80 };
    const urls = await Promise.all(
      files.map((file) => this.uploadToBlob(file, 'gallery', file.mimetype.startsWith('image/') ? opts : undefined)),
    );
    return urls;
  }

  /**
   * Issue a token that lets the browser upload exactly one file to a fixed,
   * server-chosen pathname.
   */
  async createClientUploadToken(input: { folder?: string; filename?: string; contentType?: string; size?: number }) {
    const folder = String(input.folder || '');
    const rule = CLIENT_UPLOAD_RULES[folder];
    if (!rule) throw new BadRequestException('Unsupported upload folder');
    const contentType = String(input.contentType || '').toLowerCase();
    if (!rule.types.includes(contentType)) {
      throw new BadRequestException('Unsupported file type. Use JPG, PNG, WebP, GIF, MP4, WebM or MOV.');
    }
    const size = Number(input.size) || 0;
    if (size > rule.maxBytes) {
      throw new BadRequestException(`File is too large (max ${Math.round(rule.maxBytes / 1024 / 1024)} MB)`);
    }
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) throw new BadRequestException('File storage is not configured');

    const pathname = `${folder}/${uuidv4()}${EXT_BY_TYPE[contentType]}`;
    const clientToken = await generateClientTokenFromReadWriteToken({
      token,
      pathname,
      allowedContentTypes: [contentType],
      maximumSizeInBytes: rule.maxBytes,
      validUntil: Date.now() + 60 * 60 * 1000,
      addRandomSuffix: false,
    });
    return { clientToken, pathname };
  }

  async uploadCmsFiles(files: MulterFile[]): Promise<string[]> {
    const opts: ImageOptimizeOpts = { maxWidth: 1920, maxHeight: 1080, quality: 80 };
    const urls = await Promise.all(
      files.map((file) => this.uploadToBlob(file, 'cms', opts)),
    );
    return urls;
  }

  async uploadTaskFiles(files: MulterFile[]): Promise<string[]> {
    const urls = await Promise.all(
      // Task files may be docs/pdfs — only optimize images
      files.map((file) => this.uploadToBlob(file, 'tasks', file.mimetype.startsWith('image/') ? { maxWidth: 1920, maxHeight: 1080, quality: 80 } : undefined)),
    );
    return urls;
  }

  async uploadCompanyLogo(file: MulterFile): Promise<{ url: string }> {
    const url = await this.uploadToBlob(file, 'company-logos', { maxWidth: 400, maxHeight: 400, quality: 85 });
    return { url };
  }

  async uploadFile(file: MulterFile): Promise<{ url: string }> {
    // Receipts / documents — skip image optimization to preserve fidelity
    const url = await this.uploadToBlob(file, 'receipts');
    return { url };
  }
}
