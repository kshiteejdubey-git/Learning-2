import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CoursesModule } from '../courses/courses.module';
import { ExamsLiveController } from './exams-live.controller';
import { ExamsLiveService } from './services/exams-live.service';

@Module({
  imports: [AuthModule, CoursesModule],
  controllers: [ExamsLiveController],
  providers: [ExamsLiveService],
})
export class ExamsLiveModule {}

