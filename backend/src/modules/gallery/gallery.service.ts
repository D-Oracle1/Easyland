import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/services/cache.service';
import { CreateGalleryItemDto } from './dto/create-gallery-item.dto';
import { UpdateGalleryItemDto } from './dto/update-gallery-item.dto';
import { GalleryItemType } from '@prisma/client';
import { join } from 'path';
import { existsSync, unlinkSync } from 'fs';

@Injectable()
export class GalleryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cacheService: CacheService,
  ) {}

  async findAll(query: { type?: GalleryItemType; page?: number; limit?: number }) {
    const { type, page = 1, limit = 50 } = query;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (type) where.type = type;

    const [items, total] = await Promise.all([
      this.prisma.galleryItem.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
      }),
      this.prisma.galleryItem.count({ where }),
    ]);

    return {
      data: items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findPublished(type?: GalleryItemType) {
    // Not cached: on Vercel the cache is in-memory per instance, so an admin
    // change only cleared one instance and the public site kept showing old
    // content for minutes (the keys weren't tenant-scoped either).
    const where: any = { isPublished: true };
    if (type) where.type = type;

    return this.prisma.galleryItem.findMany({
      where,
      orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async findOne(id: string) {
    const item = await this.prisma.galleryItem.findUnique({ where: { id } });
    if (!item) throw new NotFoundException('Gallery item not found');
    return item;
  }

  async create(dto: CreateGalleryItemDto) {
    // New uploads go to the TOP of the gallery (lowest order). Appending them
    // to the end buried them below every older item, so admins thought their
    // uploads weren't showing on the site. Orders may go negative; reorder
    // renumbers everything from 0 anyway.
    const minOrder = await this.prisma.galleryItem.aggregate({
      _min: { order: true },
    });
    const nextOrder = (minOrder._min.order ?? 1) - 1;

    const item = await this.prisma.galleryItem.create({
      data: {
        title: dto.title,
        description: dto.description,
        type: dto.type,
        url: dto.url,
        thumbnailUrl: dto.thumbnailUrl,
        isPublished: dto.isPublished ?? true,
        order: nextOrder,
      },
    });
    await this.cacheService.invalidate('gallery');
    return item;
  }

  async update(id: string, dto: UpdateGalleryItemDto) {
    await this.findOne(id);
    const item = await this.prisma.galleryItem.update({
      where: { id },
      data: dto,
    });
    await this.cacheService.invalidate('gallery');
    return item;
  }

  async remove(id: string) {
    const item = await this.findOne(id);

    // Delete file from disk
    this.deleteFileFromDisk(item.url);
    if (item.thumbnailUrl) this.deleteFileFromDisk(item.thumbnailUrl);

    const deleted = await this.prisma.galleryItem.delete({ where: { id } });
    await this.cacheService.invalidate('gallery');
    return deleted;
  }

  async reorder(items: { id: string; order: number }[]) {
    const updates = items.map((item) =>
      this.prisma.galleryItem.update({
        where: { id: item.id },
        data: { order: item.order },
      }),
    );
    await this.prisma.$transaction(updates);
    await this.cacheService.invalidate('gallery');
    return { success: true };
  }

  async togglePublish(id: string) {
    const item = await this.findOne(id);
    const updated = await this.prisma.galleryItem.update({
      where: { id },
      data: { isPublished: !item.isPublished },
    });
    await this.cacheService.invalidate('gallery');
    return updated;
  }

  private deleteFileFromDisk(urlPath: string) {
    try {
      // urlPath is like /uploads/gallery/uuid.jpg
      const filename = urlPath.split('/').pop();
      if (!filename) return;
      const filePath = join(process.cwd(), 'uploads', 'gallery', filename);
      if (existsSync(filePath)) {
        unlinkSync(filePath);
      }
    } catch (error) {
      console.error('Failed to delete gallery file:', error);
    }
  }
}
