import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { MaterialType } from '@prisma/client';
import { AuthenticatedUser, UserRole } from '@lms/types';
import { CurrentUser, Roles } from '../auth/decorators/auth.decorators';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { TenantGuard } from '../auth/guards/tenant.guard';
import {
  CreateCategoryDto,
  CreateChapterDto,
  CreateCouponDto,
  CreateCourseDto,
  CreateLiveClassDto,
  CreateQuestionDto,
  CreateStudentDto,
  CreateStudyMaterialDto,
  CreateSubjectDto,
  CreateTeacherDto,
  CreateTestDto,
  CreateVideoLectureDto,
  ImportStudentsCsvDto,
  SendInstituteNotificationDto,
  UpdateInstituteBrandingDto,
  UpdateStudentDto,
} from './dto/institute-admin.dto';
import { InstituteAdminService } from './services/institute-admin.service';

@ApiTags('Institute Admin')
@ApiBearerAuth()
@Controller('institute-admin')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard, PermissionsGuard)
@Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN)
export class InstituteAdminController {
  constructor(private readonly service: InstituteAdminService) {}

  private tenantIdOf(user: AuthenticatedUser): string {
    if (!user.tenantId) {
      throw new ForbiddenException('Institute tenant context is required');
    }
    return user.tenantId;
  }

  @Get('overview')
  @ApiOperation({ summary: 'Get institute dashboard overview metrics & branding' })
  getOverview(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getOverview(this.tenantIdOf(user));
  }

  // Students
  @Get('students')
  listStudents(@CurrentUser() user: AuthenticatedUser, @Query('search') search?: string) {
    return this.service.listStudents(this.tenantIdOf(user), search);
  }

  @Post('students')
  createStudent(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateStudentDto) {
    return this.service.createStudent(this.tenantIdOf(user), dto);
  }

  @Post('students/import-csv')
  importStudentsCsv(@CurrentUser() user: AuthenticatedUser, @Body() dto: ImportStudentsCsvDto) {
    return this.service.importStudentsCsv(this.tenantIdOf(user), dto);
  }

  @Patch('students/:id')
  updateStudent(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStudentDto,
  ) {
    return this.service.updateStudent(this.tenantIdOf(user), id, dto);
  }

  @Delete('students/:id')
  deleteStudent(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteStudent(this.tenantIdOf(user), id);
  }

  // Teachers
  @Get('teachers')
  listTeachers(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listTeachers(this.tenantIdOf(user));
  }

  @Post('teachers')
  createTeacher(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTeacherDto) {
    return this.service.createTeacher(this.tenantIdOf(user), dto);
  }

  @Patch('teachers/:id')
  updateTeacher(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { fullName?: string; qualification?: string; specialization?: string },
  ) {
    return this.service.updateTeacher(this.tenantIdOf(user), id, body);
  }

  @Delete('teachers/:id')
  deleteTeacher(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteTeacher(this.tenantIdOf(user), id);
  }

  // Categories, Courses, Subjects, Chapters, Videos
  @Get('categories')
  listCategories(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listCategories(this.tenantIdOf(user));
  }

  @Post('categories')
  createCategory(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCategoryDto) {
    return this.service.createCategory(this.tenantIdOf(user), dto);
  }

  @Patch('categories/:id')
  updateCategory(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { name?: string },
  ) {
    return this.service.updateCategory(this.tenantIdOf(user), id, body);
  }

  @Delete('categories/:id')
  deleteCategory(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteCategory(this.tenantIdOf(user), id);
  }

  @Get('courses')
  listCourses(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listCourses(this.tenantIdOf(user));
  }

  @Post('courses')
  createCourse(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCourseDto) {
    return this.service.createCourse(this.tenantIdOf(user), dto);
  }

  @Patch('courses/:id/publish')
  toggleCoursePublish(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body('isPublished') isPublished: boolean,
  ) {
    return this.service.toggleCoursePublish(this.tenantIdOf(user), id, Boolean(isPublished));
  }

  @Patch('courses/:id')
  updateCourse(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { title?: string; priceInPaise?: number; isPublished?: boolean },
  ) {
    return this.service.updateCourse(this.tenantIdOf(user), id, body);
  }

  @Delete('courses/:id')
  deleteCourse(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteCourse(this.tenantIdOf(user), id);
  }

  @Get('subjects')
  listSubjects(@CurrentUser() user: AuthenticatedUser, @Query('courseId') courseId?: string) {
    return this.service.listSubjects(this.tenantIdOf(user), courseId);
  }

  @Post('subjects')
  createSubject(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateSubjectDto) {
    return this.service.createSubject(this.tenantIdOf(user), dto);
  }

  @Patch('subjects/:id')
  updateSubject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { title?: string },
  ) {
    return this.service.updateSubject(this.tenantIdOf(user), id, body);
  }

  @Delete('subjects/:id')
  deleteSubject(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteSubject(this.tenantIdOf(user), id);
  }

  @Get('chapters')
  listChapters(@CurrentUser() user: AuthenticatedUser, @Query('subjectId') subjectId?: string) {
    return this.service.listChapters(this.tenantIdOf(user), subjectId);
  }

  @Post('chapters')
  createChapter(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateChapterDto) {
    return this.service.createChapter(this.tenantIdOf(user), dto);
  }

  @Patch('chapters/:id')
  updateChapter(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { title?: string },
  ) {
    return this.service.updateChapter(this.tenantIdOf(user), id, body);
  }

  @Delete('chapters/:id')
  deleteChapter(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteChapter(this.tenantIdOf(user), id);
  }

  @Get('videos')
  listVideos(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listVideos(this.tenantIdOf(user));
  }

  @Post('videos')
  createVideo(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateVideoLectureDto) {
    return this.service.createVideoLecture(this.tenantIdOf(user), dto);
  }

  @Delete('videos/:id')
  deleteVideo(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteVideo(this.tenantIdOf(user), id);
  }

  // Live Classes
  @Get('live-classes')
  listLiveClasses(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listLiveClasses(this.tenantIdOf(user));
  }

  @Post('live-classes')
  scheduleLiveClass(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateLiveClassDto) {
    return this.service.scheduleLiveClass(this.tenantIdOf(user), dto);
  }

  @Delete('live-classes/:id')
  deleteLiveClass(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteLiveClass(this.tenantIdOf(user), id);
  }

  // Tests, Question Bank & Reports
  @Get('tests')
  listTests(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listTests(this.tenantIdOf(user));
  }

  @Post('tests')
  createTest(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTestDto) {
    return this.service.createTest(this.tenantIdOf(user), dto);
  }

  @Patch('tests/:id')
  updateTest(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { title?: string; durationMinutes?: number; totalMarks?: number; isPublished?: boolean },
  ) {
    return this.service.updateTest(this.tenantIdOf(user), id, body);
  }

  @Delete('tests/:id')
  deleteTest(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteTest(this.tenantIdOf(user), id);
  }

  @Get('questions')
  listQuestions(@CurrentUser() user: AuthenticatedUser, @Query('subjectId') subjectId?: string) {
    return this.service.listQuestions(this.tenantIdOf(user), subjectId);
  }

  @Post('questions')
  createQuestion(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateQuestionDto) {
    return this.service.createQuestion(this.tenantIdOf(user), dto);
  }

  @Patch('questions/:id')
  updateQuestion(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { promptText?: string },
  ) {
    return this.service.updateQuestion(this.tenantIdOf(user), id, body);
  }

  @Delete('questions/:id')
  deleteQuestion(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteQuestion(this.tenantIdOf(user), id);
  }

  @Get('reports/performance')
  getPerformanceReports(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getPerformanceReports(this.tenantIdOf(user));
  }

  // Study Materials (PDF Notes & E-books)
  @Get('study-materials')
  listStudyMaterials(@CurrentUser() user: AuthenticatedUser, @Query('type') type?: MaterialType) {
    return this.service.listStudyMaterials(this.tenantIdOf(user), type);
  }

  @Post('study-materials')
  createStudyMaterial(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateStudyMaterialDto) {
    return this.service.createStudyMaterial(this.tenantIdOf(user), dto);
  }

  @Patch('study-materials/:id')
  updateStudyMaterial(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { title?: string; s3Key?: string; watermarkEnabled?: boolean },
  ) {
    return this.service.updateStudyMaterial(this.tenantIdOf(user), id, body);
  }

  @Delete('study-materials/:id')
  deleteStudyMaterial(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.deleteStudyMaterial(this.tenantIdOf(user), id);
  }

  // Payments, Coupons, Notifications, Branding
  @Get('payments')
  listPayments(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listPaymentsAndRevenue(this.tenantIdOf(user));
  }

  @Get('coupons')
  listCoupons(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listCoupons(this.tenantIdOf(user));
  }

  @Post('coupons')
  createCoupon(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCouponDto) {
    return this.service.createCoupon(this.tenantIdOf(user), dto);
  }

  @Patch('coupons/:id/toggle')
  toggleCoupon(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body('isActive') isActive: boolean,
  ) {
    return this.service.toggleCoupon(this.tenantIdOf(user), id, Boolean(isActive));
  }

  @Delete('coupons/:id')
  deleteCoupon(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteCoupon(this.tenantIdOf(user), id);
  }

  @Get('notifications')
  listNotifications(@CurrentUser() user: AuthenticatedUser) {
    return this.service.listNotifications(this.tenantIdOf(user));
  }

  @Post('notifications')
  sendNotification(@CurrentUser() user: AuthenticatedUser, @Body() dto: SendInstituteNotificationDto) {
    return this.service.sendNotification(this.tenantIdOf(user), dto);
  }

  @Delete('notifications/:id')
  deleteNotification(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.deleteNotification(this.tenantIdOf(user), id);
  }

  @Get('branding')
  getBranding(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getBranding(this.tenantIdOf(user));
  }

  @Patch('branding')
  updateBranding(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateInstituteBrandingDto) {
    return this.service.updateBranding(this.tenantIdOf(user), dto);
  }
}

