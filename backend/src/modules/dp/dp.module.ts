import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { DpController } from './dp.controller';
import { DpAdminController } from './dp-admin.controller';
import { DpService } from './dp.service';
import { DpCreatorGuard } from './dp-session';
import { UploadModule } from '../upload/upload.module';
import { MailService } from '../../common/services/mail.service';

@Module({
  // Secret is passed per call (dpSecret()) so DP tokens never share the staff signing key.
  imports: [JwtModule.register({}), UploadModule],
  controllers: [DpController, DpAdminController],
  providers: [DpService, DpCreatorGuard, MailService],
})
export class DpModule {}
