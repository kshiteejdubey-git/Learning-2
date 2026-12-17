import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import * as fs from 'fs';
import * as path from 'path';
import { AuthenticatedUser, UserRole } from '@lms/types';
import { CurrentUser, Public, Roles } from '../auth/decorators/auth.decorators';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { TenantGuard } from '../auth/guards/tenant.guard';
import {
  AttachLiveRecordingDto,
  AttachQuestionsToTestDto,
  CreateExamQuestionDto,
  CreateTestSeriesDto,
  ScheduleLiveSessionDto,
  SubmitExamAttemptDto,
} from './dto/exams-live.dto';
import { ExamsLiveService } from './services/exams-live.service';

@ApiTags('Examinations & Live Classes')
@ApiBearerAuth()
@Controller('exams-live')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
export class ExamsLiveController {
  constructor(private readonly service: ExamsLiveService) {}

  private tenantIdOf(user: AuthenticatedUser): string {
    if (!user.tenantId) throw new ForbiddenException('Institute context required');
    return user.tenantId;
  }

  // ---------------- TEST SERIES ----------------

  @Post('tests')
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a test series with negative marking, schedule & randomization' })
  createTest(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTestSeriesDto) {
    return this.service.createTestSeries(this.tenantIdOf(user), dto);
  }

  @Post('questions')
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create single-correct or multi-correct MCQ question' })
  createQuestion(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateExamQuestionDto) {
    return this.service.createQuestion(this.tenantIdOf(user), dto);
  }

  @Post('tests/:testId/questions')
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Attach questions to a test' })
  attachQuestions(
    @CurrentUser() user: AuthenticatedUser,
    @Param('testId', ParseUUIDPipe) testId: string,
    @Body() dto: AttachQuestionsToTestDto,
  ) {
    return this.service.attachQuestionsToTest(this.tenantIdOf(user), testId, dto);
  }

  @Post('student/tests/:testId/start')
  @ApiOperation({ summary: 'Start test attempt (enforces schedule & randomizes if configured)' })
  startAttempt(
    @CurrentUser() user: AuthenticatedUser,
    @Param('testId', ParseUUIDPipe) testId: string,
  ) {
    return this.service.startStudentAttempt(this.tenantIdOf(user), user.userId, testId);
  }

  @Post('student/tests/:testId/submit')
  @ApiOperation({ summary: 'Submit or auto-submit test attempt for automatic evaluation & ranking' })
  submitAttempt(
    @CurrentUser() user: AuthenticatedUser,
    @Param('testId', ParseUUIDPipe) testId: string,
    @Body() dto: SubmitExamAttemptDto,
  ) {
    return this.service.submitStudentAttempt(this.tenantIdOf(user), user.userId, testId, dto);
  }

  @Get('tests/:testId/analytics')
  @ApiOperation({ summary: 'Get test analytics, average/topper score, and student leaderboard' })
  getAnalytics(
    @CurrentUser() user: AuthenticatedUser,
    @Param('testId', ParseUUIDPipe) testId: string,
  ) {
    return this.service.getTestAnalyticsAndLeaderboard(this.tenantIdOf(user), testId);
  }

  // ---------------- LIVE CLASSES ----------------

  @Post('live-classes')
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Schedule live class and notify enrolled students' })
  scheduleLiveClass(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ScheduleLiveSessionDto,
  ) {
    return this.service.scheduleLiveClass(this.tenantIdOf(user), dto);
  }

  @Patch('live-classes/:id/recording')
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Attach Bunny Stream recording to completed live class' })
  attachRecording(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AttachLiveRecordingDto,
  ) {
    return this.service.attachRecording(this.tenantIdOf(user), id, dto);
  }

  @Post('live-classes/:id/upload-recording')
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN, UserRole.TEACHER)
  @UseInterceptors(FileInterceptor('file'))
  @ApiOperation({ summary: 'Upload in-browser live class recording directly to Video Lectures' })
  uploadRecording(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file?: { buffer?: Buffer },
    @Body('durationSeconds') durationSeconds?: string,
  ) {
    return this.service.uploadRecordingFile(
      this.tenantIdOf(user),
      id,
      file?.buffer,
      Number(durationSeconds) || 0,
    );
  }

  @Post('student/live-classes/:id/join')
  @ApiOperation({ summary: 'Verify enrollment, record attendance, and return join/recording URL' })
  joinLiveClass(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.joinLiveClassAsStudent(this.tenantIdOf(user), user.userId, id);
  }

  @Get('live-classes/:id/attendance')
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get attendance roster for a live class' })
  getAttendance(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.getLiveClassAttendance(this.tenantIdOf(user), id);
  }

  @Public()
  @Get('recordings/:tenantId/:filename')
  @ApiOperation({ summary: 'Serve local dev live-class recording when Bunny Stream is unconfigured' })
  streamLocalRecording(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('filename') filename: string,
    @Res() res: Response,
  ) {
    const safeName = path.basename(filename);
    const filePath = path.join(process.cwd(), 'uploads', 'recordings', tenantId, safeName);
    if (!fs.existsSync(filePath)) {
      throw new NotFoundException('Recording file not found');
    }
    res.sendFile(filePath);
  }
}
