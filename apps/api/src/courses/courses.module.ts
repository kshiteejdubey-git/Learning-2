import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CoursesController } from './courses.controller';
import { BunnyStreamService } from './services/bunny-stream.service';
import { CoursesService } from './services/courses.service';

@Module({
  imports: [AuthModule],
  controllers: [CoursesController],
  providers: [CoursesService, BunnyStreamService],
  exports: [CoursesService, BunnyStreamService],
})
export class CoursesModule {}

