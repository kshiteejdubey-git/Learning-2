import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthenticatedUser, UserRole } from '@lms/types';
import {
  CurrentUser,
  RequirePermissions,
  Roles,
} from '../auth/decorators/auth.decorators';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import {
  BroadcastNotificationDto,
  CreateInstituteDto,
  PaginationQueryDto,
  ToggleWhiteLabelPublishDto,
  UpdateDomainStatusDto,
  UpdateInstituteStatusDto,
  UpdatePlatformSettingsDto,
  UpdateSubscriptionStatusDto,
  UpdateTicketDto,
  UpsertSubscriptionPlanDto,
} from './dto/super-admin.dto';
import { SuperAdminService } from './services/super-admin.service';

@ApiTags('Super Admin')
@ApiBearerAuth()
@Controller('super-admin')
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Roles(UserRole.SUPER_ADMIN)
@RequirePermissions('platform:manage')
export class SuperAdminController {
  constructor(private readonly superAdminService: SuperAdminService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get platform KPI metrics, plan distribution, and recent audit activity' })
  getDashboard() {
    return this.superAdminService.getDashboardOverview();
  }

  @Get('institutes')
  @ApiOperation({ summary: 'List all coaching institutes with search, filter, and pagination' })
  listInstitutes(@Query() query: PaginationQueryDto) {
    return this.superAdminService.listInstitutes(query);
  }

  @Post('institutes')
  @ApiOperation({ summary: 'Onboard a new coaching institute' })
  createInstitute(@Body() dto: CreateInstituteDto, @CurrentUser() user: AuthenticatedUser) {
    return this.superAdminService.createInstitute(dto, user.userId);
  }

  @Patch('institutes/:id/status')
  @ApiOperation({ summary: 'Activate or suspend an institute' })
  updateInstituteStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateInstituteStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.superAdminService.updateInstituteStatus(id, dto.status, user.userId);
  }

  @Get('plans')
  @ApiOperation({ summary: 'List SaaS subscription plans' })
  listPlans() {
    return this.superAdminService.listSubscriptionPlans();
  }

  @Put('plans')
  @ApiOperation({ summary: 'Create or update a SaaS subscription plan tier' })
  upsertPlan(@Body() dto: UpsertSubscriptionPlanDto) {
    return this.superAdminService.upsertSubscriptionPlan(dto);
  }

  @Get('subscriptions')
  @ApiOperation({ summary: 'List institute SaaS subscriptions' })
  listSubscriptions(@Query() query: PaginationQueryDto) {
    return this.superAdminService.listSubscriptions(query);
  }

  @Patch('subscriptions/:id/status')
  @ApiOperation({ summary: 'Update subscription status' })
  updateSubscriptionStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSubscriptionStatusDto,
  ) {
    return this.superAdminService.updateSubscriptionStatus(id, dto.status);
  }

  @Get('revenue')
  @ApiOperation({ summary: 'Get MRR, ARR, and tier revenue breakdown' })
  getRevenue() {
    return this.superAdminService.getRevenueAnalytics();
  }

  @Get('storage')
  @ApiOperation({ summary: 'Get per-institute S3 storage usage' })
  getStorage(@Query() query: PaginationQueryDto) {
    return this.superAdminService.getStorageUsage(query);
  }

  @Get('videos')
  @ApiOperation({ summary: 'Get per-institute Bunny Stream video usage' })
  getVideos(@Query() query: PaginationQueryDto) {
    return this.superAdminService.getVideoUsage(query);
  }

  @Get('white-label')
  @ApiOperation({ summary: 'List white-label app & branding configurations' })
  listWhiteLabel(@Query() query: PaginationQueryDto) {
    return this.superAdminService.listWhiteLabelConfigs(query);
  }

  @Patch('white-label/:id/publish')
  @ApiOperation({ summary: 'Toggle white-label app publish state' })
  toggleWhiteLabel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ToggleWhiteLabelPublishDto,
  ) {
    return this.superAdminService.toggleWhiteLabelPublish(id, dto.isPublished);
  }

  @Get('domains')
  @ApiOperation({ summary: 'List custom domains across all institutes' })
  listDomains(@Query() query: PaginationQueryDto) {
    return this.superAdminService.listDomains(query);
  }

  @Patch('domains/:id/status')
  @ApiOperation({ summary: 'Update custom domain SSL verification status' })
  updateDomainStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDomainStatusDto,
  ) {
    return this.superAdminService.updateDomainStatus(id, dto.sslStatus);
  }

  @Get('tickets')
  @ApiOperation({ summary: 'List institute support tickets' })
  listTickets(@Query() query: PaginationQueryDto) {
    return this.superAdminService.listSupportTickets(query);
  }

  @Patch('tickets/:id')
  @ApiOperation({ summary: 'Update support ticket status or priority' })
  updateTicket(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTicketDto) {
    return this.superAdminService.updateSupportTicket(id, dto);
  }

  @Get('notifications')
  @ApiOperation({ summary: 'List platform notifications' })
  listNotifications(@Query() query: PaginationQueryDto) {
    return this.superAdminService.listNotifications(query);
  }

  @Post('notifications/broadcast')
  @ApiOperation({ summary: 'Broadcast announcement to all institute owners and admins' })
  broadcastNotification(@Body() dto: BroadcastNotificationDto) {
    return this.superAdminService.broadcastNotification(dto);
  }

  @Get('admins')
  @ApiOperation({ summary: 'List Super Admin, Institute Owner, and Institute Admin accounts' })
  listAdmins(@Query() query: PaginationQueryDto) {
    return this.superAdminService.listAdminUsers(query);
  }

  @Get('audit-logs')
  @ApiOperation({ summary: 'List immutable platform audit logs' })
  listAuditLogs(@Query() query: PaginationQueryDto) {
    return this.superAdminService.listAuditLogs(query);
  }

  @Get('settings')
  @ApiOperation({ summary: 'Get global platform settings' })
  getSettings() {
    return this.superAdminService.getPlatformSettings();
  }

  @Patch('settings')
  @ApiOperation({ summary: 'Update global platform settings' })
  updateSettings(@Body() dto: UpdatePlatformSettingsDto, @CurrentUser() user: AuthenticatedUser) {
    return this.superAdminService.updatePlatformSettings(dto, user.userId);
  }
}

