import { Body, Controller, Delete, Get, Param, Patch, Query, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { IsBoolean } from 'class-validator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { DpService } from './dp.service';

class FlagDto {
  @IsBoolean() value: boolean;
}

/** Easyland admins: participants (marketing contacts), moderation. */
@ApiTags('DP Maker (admin)')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SUPER_ADMIN', 'ADMIN')
@Controller('dp/admin')
export class DpAdminController {
  constructor(private readonly dp: DpService) {}

  @Get('summary')
  summary() {
    return this.dp.adminSummary();
  }

  @Get('participants')
  participants(@Query() q: { search?: string; bannerId?: string; consent?: string; page?: number; limit?: number }) {
    return this.dp.adminParticipants(q);
  }

  @Get('participants/export')
  async exportCsv(@Query() q: { search?: string; bannerId?: string; consent?: string }, @Res() res: Response) {
    const csv = await this.dp.adminParticipantsCsv(q);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="dp-participants-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send('﻿' + csv); // BOM so Excel reads names with accents correctly
  }

  @Get('banners')
  banners(@Query() q: { search?: string }) {
    return this.dp.adminBanners(q);
  }

  @Patch('banners/:id/hidden')
  setHidden(@Param('id') id: string, @Body() body: FlagDto) {
    return this.dp.adminSetBannerHidden(id, body.value);
  }

  @Delete('banners/:id')
  deleteBanner(@Param('id') id: string) {
    return this.dp.adminDeleteBanner(id);
  }

  @Get('creators')
  creators() {
    return this.dp.adminCreators();
  }

  @Patch('creators/:id/blocked')
  setBlocked(@Param('id') id: string, @Body() body: FlagDto) {
    return this.dp.adminSetCreatorBlocked(id, body.value);
  }
}
