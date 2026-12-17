import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { InstituteAdminController } from './institute-admin.controller';
import { InstituteAdminService } from './services/institute-admin.service';

@Module({
  imports: [AuthModule],
  controllers: [InstituteAdminController],
  providers: [InstituteAdminService],
})
export class InstituteAdminModule {}

