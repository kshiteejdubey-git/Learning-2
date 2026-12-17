import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { MaterialType } from '@prisma/client';
import { Request, Response } from 'express';
import { AuthenticatedUser } from '@lms/types';
import { CurrentUser, Public } from '../auth/decorators/auth.decorators';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { TenantGuard } from '../auth/guards/tenant.guard';
import {
  EnrollCourseDto,
  StudentRegisterDto,
  SubmitTestDto,
  UpdateLessonProgressDto,
  UpdateStudentProfileDto,
} from './dto/student-portal.dto';
import { StudentPortalService } from './services/student-portal.service';

@ApiTags('Student Learning Portal')
@Controller('student')
@UseGuards(JwtAuthGuard, TenantGuard)
export class StudentPortalController {
  constructor(private readonly service: StudentPortalService) {}

  private tenantIdOf(user: AuthenticatedUser): string {
    if (!user.tenantId) throw new ForbiddenException('Institute context required');
    return user.tenantId;
  }

  @Public()
  @Get('public/catalog')
  @ApiOperation({ summary: 'Get institute branding, categories, and published courses' })
  getPublicCatalog(
    @Req() req: Request,
    @Query('slug') slug?: string,
    @Query('search') search?: string,
    @Query('category') category?: string,
  ) {
    return this.service.getPublicCatalog(req.headers.host, slug, search, category);
  }

  @Public()
  @Get('public/courses/:slug')
  @ApiOperation({ summary: 'Get public course details and curriculum' })
  getCourseDetails(
    @Param('slug') courseSlug: string,
    @Req() req: Request,
    @Query('instituteSlug') instituteSlug?: string,
  ) {
    return this.service.getPublicCourseDetails(courseSlug, req.headers.host, instituteSlug);
  }

  @Public()
  @Post('auth/register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new student in the resolved institute' })
  async register(
    @Body() dto: StudentRegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.service.registerStudent(dto, {
      host: req.headers.host,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    res.cookie('lms_refresh_token', result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/api/v1/auth',
      maxAge: 30 * 24 * 60 * 60 * 1000,
    });
    return result;
  }

  @Post('courses/:courseId/enroll')
  @ApiBearerAuth()
  enrollCourse(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Body() dto: EnrollCourseDto,
  ) {
    return this.service.enrollCourse(this.tenantIdOf(user), user.userId, courseId, dto);
  }

  @Get('my-learning')
  @ApiBearerAuth()
  getMyLearning(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getMyLearning(this.tenantIdOf(user), user.userId);
  }

  @Get('lessons/:lessonId/watch')
  @ApiBearerAuth()
  watchLesson(
    @CurrentUser() user: AuthenticatedUser,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
  ) {
    return this.service.watchLesson(this.tenantIdOf(user), user.userId, lessonId);
  }

  @Post('lessons/:lessonId/progress')
  @ApiBearerAuth()
  updateProgress(
    @CurrentUser() user: AuthenticatedUser,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
    @Body() dto: UpdateLessonProgressDto,
  ) {
    return this.service.updateLessonProgress(this.tenantIdOf(user), user.userId, lessonId, dto);
  }

  @Get('live-classes')
  @ApiBearerAuth()
  getLiveClasses(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getLiveClasses(this.tenantIdOf(user));
  }

  @Get('tests')
  @ApiBearerAuth()
  listTests(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listTests(this.tenantIdOf(user));
  }

  @Get('tests/:testId')
  @ApiBearerAuth()
  getTestDetails(
    @CurrentUser() user: AuthenticatedUser,
    @Param('testId', ParseUUIDPipe) testId: string,
  ) {
    return this.service.getTestDetails(this.tenantIdOf(user), testId);
  }

  @Post('tests/:testId/start')
  @ApiBearerAuth()
  startTest(
    @CurrentUser() user: AuthenticatedUser,
    @Param('testId', ParseUUIDPipe) testId: string,
  ) {
    return this.service.startTestAttempt(this.tenantIdOf(user), user.userId, testId);
  }

  @Post('tests/:testId/submit')
  @ApiBearerAuth()
  submitTest(
    @CurrentUser() user: AuthenticatedUser,
    @Param('testId', ParseUUIDPipe) testId: string,
    @Body() dto: SubmitTestDto,
  ) {
    return this.service.submitTestAttempt(this.tenantIdOf(user), user.userId, testId, dto);
  }

  @Get('tests/:testId/results')
  @ApiBearerAuth()
  getTestResults(
    @CurrentUser() user: AuthenticatedUser,
    @Param('testId', ParseUUIDPipe) testId: string,
  ) {
    return this.service.getTestResults(this.tenantIdOf(user), user.userId, testId);
  }

  @Get('study-materials')
  @ApiBearerAuth()
  getStudyMaterials(
    @CurrentUser() user: AuthenticatedUser,
    @Query('type') type?: MaterialType,
  ) {
    return this.service.getStudyMaterials(this.tenantIdOf(user), type);
  }

  @Get('study-materials/:id/stream')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Stream protected PDF bytes for in-app canvas viewing only' })
  async streamStudyMaterial(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    const result = await this.service.getProtectedStudyMaterialStream(
      this.tenantIdOf(user),
      user.userId,
      id,
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline; filename="protected-material.pdf"');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.send(result.buffer);
  }

  @Get('payments')
  @ApiBearerAuth()
  getPaymentHistory(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getPaymentHistory(this.tenantIdOf(user), user.userId);
  }

  @Get('profile')
  @ApiBearerAuth()
  getProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getProfile(this.tenantIdOf(user), user.userId);
  }

  @Patch('profile')
  @ApiBearerAuth()
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateStudentProfileDto,
  ) {
    return this.service.updateProfile(this.tenantIdOf(user), user.userId, dto);
  }
}

