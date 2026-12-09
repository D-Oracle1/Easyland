import {
  Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Post, Put, Query, Req, Res, UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtService } from '@nestjs/jwt';
import type { Request, Response } from 'express';
import { DpService } from './dp.service';
import { clearDpSession, DpCreatorGuard, DpCreatorRequest, setDpSession } from './dp-session';
import {
  DpBannerDto, DpForgotPasswordDto, DpLoginDto, DpParticipantDto, DpResetPasswordDto, DpSignupDto, DpUploadTokenDto,
} from './dto/dp.dto';
import { DP_CATEGORIES } from './dp.constants';

/** Public DP Maker API: creator accounts, banners, and visitor sign-ups. */
@ApiTags('DP Maker')
@Controller('dp')
export class DpController {
  constructor(private readonly dp: DpService, private readonly jwt: JwtService) {}

  // ─── Creator auth (own cookie session, separate from staff logins) ─────────

  @Post('auth/signup')
  @Throttle({ default: { ttl: 60000, limit: 5 } })
  async signup(@Body() dto: DpSignupDto, @Res({ passthrough: true }) res: Response) {
    const creator = await this.dp.signup(dto);
    await setDpSession(res, this.jwt, creator.id);
    return creator;
  }

  @Post('auth/login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60000, limit: 8 } })
  async login(@Body() dto: DpLoginDto, @Res({ passthrough: true }) res: Response) {
    const creator = await this.dp.login(dto);
    await setDpSession(res, this.jwt, creator.id);
    return creator;
  }

  @Post('auth/logout')
  @HttpCode(HttpStatus.OK)
  logout(@Res({ passthrough: true }) res: Response) {
    clearDpSession(res);
    return { ok: true };
  }

  @Get('auth/me')
  @UseGuards(DpCreatorGuard)
  me(@Req() req: DpCreatorRequest) {
    return this.dp.me(req.dpCreator!.id);
  }

  @Post('auth/forgot-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60000, limit: 3 } })
  forgot(@Body() dto: DpForgotPasswordDto, @Req() req: Request) {
    // Link goes to the tenant's own domain (never a client-supplied Origin).
    const domain = req.tenant?.company?.domain || req.tenant?.domain;
    const origin = domain && !/localhost|vercel\.app$/.test(domain)
      ? `https://${domain}`
      : process.env.APP_URL || process.env.FRONTEND_URL || 'https://easylandng.com';
    return this.dp.forgotPassword(dto.email, origin.replace(/\/$/, ''));
  }

  @Post('auth/reset-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60000, limit: 5 } })
  reset(@Body() dto: DpResetPasswordDto) {
    return this.dp.resetPassword(dto);
  }

  // ─── Public banners ────────────────────────────────────────────────────────

  @Get('categories')
  categories() {
    return DP_CATEGORIES;
  }

  @Get('banners')
  @ApiOperation({ summary: 'Browse published DP banners' })
  list(@Query() q: { search?: string; sort?: string; category?: string; page?: number; limit?: number }) {
    return this.dp.listPublic(q);
  }

  @Get('banners/:slug')
  get(@Param('slug') slug: string, @Query('track') track?: string) {
    // track=0: link previews (WhatsApp, Facebook) shouldn't count as views
    return this.dp.getBySlug(slug, track !== '0');
  }

  @Post('banners/:slug/participants')
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  @ApiOperation({ summary: 'Record a visitor who made a DP (name, phone, email)' })
  participate(@Param('slug') slug: string, @Body() dto: DpParticipantDto) {
    return this.dp.addParticipant(slug, dto);
  }

  // ─── Creator's own banners ─────────────────────────────────────────────────

  @Get('my/banners')
  @UseGuards(DpCreatorGuard)
  mine(@Req() req: DpCreatorRequest) {
    return this.dp.listMine(req.dpCreator!.id);
  }

  @Get('my/banners/:id')
  @UseGuards(DpCreatorGuard)
  getMine(@Req() req: DpCreatorRequest, @Param('id') id: string) {
    return this.dp.getMine(req.dpCreator!.id, id);
  }

  @Post('my/banners')
  @UseGuards(DpCreatorGuard)
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  create(@Req() req: DpCreatorRequest, @Body() dto: DpBannerDto) {
    return this.dp.createBanner(req.dpCreator!.id, dto);
  }

  @Put('my/banners/:id')
  @UseGuards(DpCreatorGuard)
  update(@Req() req: DpCreatorRequest, @Param('id') id: string, @Body() dto: DpBannerDto) {
    return this.dp.updateBanner(req.dpCreator!.id, id, dto);
  }

  @Delete('my/banners/:id')
  @UseGuards(DpCreatorGuard)
  remove(@Req() req: DpCreatorRequest, @Param('id') id: string) {
    return this.dp.deleteBanner(req.dpCreator!.id, id);
  }

  @Post('my/upload-token')
  @UseGuards(DpCreatorGuard)
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  uploadToken(@Body() dto: DpUploadTokenDto) {
    return this.dp.uploadToken(dto);
  }
}
