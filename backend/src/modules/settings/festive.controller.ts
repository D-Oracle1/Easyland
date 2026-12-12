import { Body, Controller, Get, Header, Put, UseGuards, ValidationPipe } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { FestiveSettings, SettingsService } from './settings.service';

/** Public read of the Christmas switches (carols, fireworks, volumes). */
@ApiTags('Settings')
@Controller('settings/festive')
export class FestivePublicController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Christmas features: carols and fireworks switches and volumes' })
  get() {
    return this.settings.getFestiveSettings();
  }
}

@ApiTags('Settings')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('SUPER_ADMIN', 'ADMIN')
@Controller('settings/festive')
export class FestiveAdminController {
  constructor(private readonly settings: SettingsService) {}

  @Put()
  @ApiOperation({ summary: 'Update the Christmas features (admins)' })
  update(
    @Body(new ValidationPipe({ whitelist: false, forbidNonWhitelisted: false, transform: false }))
    body: Partial<FestiveSettings>,
  ) {
    return this.settings.updateFestiveSettings(body);
  }
}
