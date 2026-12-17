import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { StudentPortalService } from './services/student-portal.service';
import { StudentPortalController } from './student-portal.controller';

@Module({
  imports: [AuthModule],
  controllers: [StudentPortalController],
  providers: [StudentPortalService],
})
export class StudentPortalModule {}

