import { Module } from '@nestjs/common';
import { SettingsService } from './settings.service';
import { SettingsController } from './settings.controller';
import { FestiveAdminController, FestivePublicController } from './festive.controller';

@Module({
  controllers: [SettingsController, FestivePublicController, FestiveAdminController],
  providers: [SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}
