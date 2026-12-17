import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthenticatedUser, UserRole } from '@lms/types';
import {
  CurrentUser,
  Public,
  RequirePermissions,
  Roles,
} from '../auth/decorators/auth.decorators';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { TenantGuard } from '../auth/guards/tenant.guard';
import {
  CreateDomainDto,
  UpdateInstituteSettingsDto,
  UpdateWhiteLabelDto,
} from './dto/tenancy.dto';
import { TenancyService } from './services/tenancy.service';

@ApiTags('Multi-Tenancy & White-Label')
@Controller('tenancy')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard, PermissionsGuard)
export class TenancyController {
  constructor(private readonly tenancyService: TenancyService) {}

  @Public()
  @Get('public/institutes')
  @ApiOperation({ summary: 'SaaS Model: List active institutes for common student app selection' })
  listPublicInstitutes() {
    return this.tenancyService.listPublicInstitutes();
  }

  @Public()
  @Get('public/resolve')
  @ApiOperation({ summary: 'White-Label Model: Resolve branding & app config by domain or slug' })
  resolvePublicBranding(@Req() req: Request, @Query('slug') slug?: string) {
    return this.tenancyService.resolvePublicBranding(req.headers.host, slug);
  }

  @Get('settings')
  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN)
  @RequirePermissions('institute:manage')
  @ApiOperation({ summary: 'Get independent institute settings' })
  getSettings(@CurrentUser() user: AuthenticatedUser) {
    return this.tenancyService.getInstituteSettings(this.requireTenantId(user));
  }

  @Patch('settings')
  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN)
  @RequirePermissions('institute:manage')
  @ApiOperation({ summary: 'Update independent institute settings' })
  updateSettings(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateInstituteSettingsDto,
  ) {
    return this.tenancyService.updateInstituteSettings(this.requireTenantId(user), dto);
  }

  @Get('white-label')
  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN)
  @RequirePermissions('whitelabel:manage')
  @ApiOperation({ summary: 'Get white-label branding & Android app settings' })
  getWhiteLabel(@CurrentUser() user: AuthenticatedUser) {
    return this.tenancyService.getWhiteLabelSettings(this.requireTenantId(user));
  }

  @Patch('white-label')
  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN)
  @RequirePermissions('whitelabel:manage')
  @ApiOperation({ summary: 'Update white-label branding & Android app settings' })
  updateWhiteLabel(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateWhiteLabelDto,
  ) {
    return this.tenancyService.updateWhiteLabelSettings(this.requireTenantId(user), dto);
  }

  @Get('domains')
  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN)
  @RequirePermissions('whitelabel:manage')
  @ApiOperation({ summary: 'List custom domains for the institute' })
  listDomains(@CurrentUser() user: AuthenticatedUser) {
    return this.tenancyService.listDomains(this.requireTenantId(user));
  }

  @Post('domains')
  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN)
  @RequirePermissions('whitelabel:manage')
  @ApiOperation({ summary: 'Register a custom white-label domain for the institute' })
  addDomain(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateDomainDto) {
    return this.tenancyService.addDomain(this.requireTenantId(user), dto);
  }

  @Get('workspace/students')
  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'List tenant-isolated students' })
  getStudents(@CurrentUser() user: AuthenticatedUser) {
    return this.tenancyService.getStudents(this.requireTenantId(user));
  }

  @Get('workspace/teachers')
  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN)
  @ApiOperation({ summary: 'List tenant-isolated teachers' })
  getTeachers(@CurrentUser() user: AuthenticatedUser) {
    return this.tenancyService.getTeachers(this.requireTenantId(user));
  }

  @Get('workspace/courses')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List tenant-isolated courses' })
  getCourses(@CurrentUser() user: AuthenticatedUser) {
    return this.tenancyService.getCourses(this.requireTenantId(user));
  }

  @Get('workspace/courses/:courseId')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get a single course strictly within the authenticated tenant' })
  getCourseById(
    @CurrentUser() user: AuthenticatedUser,
    @Param('courseId', ParseUUIDPipe) courseId: string,
  ) {
    return this.tenancyService.getCourseById(this.requireTenantId(user), courseId);
  }

  @Get('workspace/payments')
  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN)
  @RequirePermissions('payment:read')
  @ApiOperation({ summary: 'List tenant-isolated student payments' })
  getPayments(@CurrentUser() user: AuthenticatedUser) {
    return this.tenancyService.getPayments(this.requireTenantId(user));
  }

  @Get('workspace/study-materials')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List tenant-isolated study materials' })
  getStudyMaterials(@CurrentUser() user: AuthenticatedUser) {
    return this.tenancyService.getStudyMaterials(this.requireTenantId(user));
  }

  private requireTenantId(user: AuthenticatedUser): string {
    if (!user.tenantId) {
      throw new ForbiddenException('Tenant context is required for this operation');
    }
    return user.tenantId;
  }
}

