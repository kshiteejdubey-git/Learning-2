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
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthenticatedUser, UserRole } from '@lms/types';
import { CurrentUser, Public, Roles } from '../auth/decorators/auth.decorators';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { TenantGuard } from '../auth/guards/tenant.guard';
import {
  BunnyWebhookDto,
  CreateManagedChapterDto,
  CreateManagedCourseDto,
  CreateManagedSubjectDto,
  CreateResourceLessonDto,
  CreateVideoLessonDto,
  UpdateCoursePricingDto,
} from './dto/courses.dto';
import { CoursesService } from './services/courses.service';

@ApiTags('Courses & Bunny Stream')
@Controller('courses')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  private tenantIdOf(user: AuthenticatedUser): string {
    if (!user.tenantId) throw new ForbiddenException('Institute context required');
    return user.tenantId;
  }

  // ---------------- ADMIN & TEACHER APIS ----------------

  @Post()
  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a free or paid course with validity' })
  createCourse(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateManagedCourseDto) {
    return this.coursesService.createCourse(this.tenantIdOf(user), dto);
  }

  @Patch(':courseId/pricing')
  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN)
  @ApiOperation({ summary: 'Update course price, discount, validity, or publish state' })
  updatePricing(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Body() dto: UpdateCoursePricingDto,
  ) {
    return this.coursesService.updateCoursePricing(this.tenantIdOf(user), courseId, dto);
  }

  @Post(':courseId/subjects')
  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Add a subject to a course' })
  createSubject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Body() dto: CreateManagedSubjectDto,
  ) {
    return this.coursesService.createSubject(this.tenantIdOf(user), courseId, dto);
  }

  @Post('subjects/:subjectId/chapters')
  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Add a chapter to a subject' })
  createChapter(
    @CurrentUser() user: AuthenticatedUser,
    @Param('subjectId', ParseUUIDPipe) subjectId: string,
    @Body() dto: CreateManagedChapterDto,
  ) {
    return this.coursesService.createChapter(this.tenantIdOf(user), subjectId, dto);
  }

  @Post('chapters/:chapterId/lessons/video')
  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a video lesson and initialize Bunny Stream TUS upload' })
  createVideoLesson(
    @CurrentUser() user: AuthenticatedUser,
    @Param('chapterId', ParseUUIDPipe) chapterId: string,
    @Body() dto: CreateVideoLessonDto,
  ) {
    return this.coursesService.createVideoLesson(this.tenantIdOf(user), chapterId, dto);
  }

  @Post('chapters/:chapterId/lessons/material')
  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Add PDF notes or downloadable resource lesson to a chapter' })
  createResourceLesson(
    @CurrentUser() user: AuthenticatedUser,
    @Param('chapterId', ParseUUIDPipe) chapterId: string,
    @Body() dto: CreateResourceLessonDto,
  ) {
    return this.coursesService.createResourceLesson(this.tenantIdOf(user), chapterId, dto);
  }

  @Get('admin/hierarchy/:courseId')
  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get full Course -> Subject -> Chapter -> Lessons hierarchy' })
  getAdminHierarchy(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ) {
    return this.coursesService.getCourseHierarchy(this.tenantIdOf(user), courseId);
  }

  // ---------------- STUDENT APIS ----------------

  @Get('student/list')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List published courses for authenticated student institute' })
  listStudentCourses(@CurrentUser() user: AuthenticatedUser) {
    return this.coursesService.listStudentCourses(this.tenantIdOf(user));
  }

  @Post('student/:courseId/enroll')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Enroll student in a free or paid course' })
  enroll(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ) {
    return this.coursesService.enrollStudentInCourse(this.tenantIdOf(user), user.userId, courseId);
  }

  @Get('student/lessons/:lessonId/playback')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify enrollment & issue signed Bunny Stream playback URL' })
  getPlayback(
    @CurrentUser() user: AuthenticatedUser,
    @Param('lessonId', ParseUUIDPipe) lessonId: string,
  ) {
    return this.coursesService.getSignedLessonPlayback(
      this.tenantIdOf(user),
      user.userId,
      lessonId,
    );
  }

  // ---------------- WEBHOOK ----------------

  @Public()
  @Post('webhooks/bunny')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bunny Stream video transcoding status webhook' })
  bunnyWebhook(@Body() dto: BunnyWebhookDto) {
    return this.coursesService.handleBunnyWebhook(dto);
  }
}

