import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthenticatedUser, UserRole } from '@lms/types';
import { CurrentUser, Public, Roles } from '../auth/decorators/auth.decorators';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { TenantGuard } from '../auth/guards/tenant.guard';
import {
  CreateSaasSubscriptionDto,
  CreateStudentOrderDto,
  RefundPaymentDto,
  VerifyRazorpayPaymentDto,
} from './dto/billing.dto';
import { BillingService } from './services/billing.service';

@ApiTags('Billing & Razorpay Payments')
@Controller('billing')
@UseGuards(JwtAuthGuard, TenantGuard, RolesGuard)
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  private tenantIdOf(user: AuthenticatedUser): string {
    if (!user.tenantId) throw new ForbiddenException('Institute context required');
    return user.tenantId;
  }

  // ---------------- PLATFORM SAAS SUBSCRIPTIONS (Institute -> Platform) ----------------

  @Public()
  @Get('saas/plans')
  @ApiOperation({ summary: 'List active SaaS subscription plans' })
  listSaasPlans() {
    return this.billingService.listSaasPlans();
  }

  @Post('saas/subscribe')
  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN)
  @ApiOperation({ summary: 'Subscribe institute to monthly or annual SaaS plan + generate invoice' })
  subscribe(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateSaasSubscriptionDto) {
    return this.billingService.subscribeInstitute(this.tenantIdOf(user), dto);
  }

  @Post('saas/subscriptions/:id/renew')
  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Renew an institute SaaS subscription & issue GST invoice' })
  renew(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.billingService.renewSubscription(this.tenantIdOf(user), id);
  }

  @Post('saas/expire-overdue')
  @ApiBearerAuth()
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Mark overdue active SaaS subscriptions as PAST_DUE' })
  expireOverdue() {
    return this.billingService.expireOverdueSubscriptions();
  }

  @Get('saas/invoices')
  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN)
  @ApiOperation({ summary: 'Get platform SaaS subscription invoices for the institute' })
  getSaasInvoices(@CurrentUser() user: AuthenticatedUser) {
    return this.billingService.getInstituteSaasInvoices(this.tenantIdOf(user));
  }

  // ---------------- STUDENT PAYMENTS (Student -> Institute) ----------------

  @Post('student/orders')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create Razorpay order for Course or Test Series purchase' })
  createStudentOrder(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateStudentOrderDto) {
    return this.billingService.createStudentCheckoutOrder(
      this.tenantIdOf(user),
      user.userId,
      dto,
    );
  }

  @Post('student/verify')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify Razorpay HMAC signature, capture payment, and activate enrollment' })
  verifyStudentPayment(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: VerifyRazorpayPaymentDto,
  ) {
    return this.billingService.verifyStudentPayment(this.tenantIdOf(user), user.userId, dto);
  }

  @Post('student/payments/:paymentId/refund')
  @ApiBearerAuth()
  @Roles(UserRole.INSTITUTE_OWNER, UserRole.INSTITUTE_ADMIN)
  @ApiOperation({ summary: 'Refund a student payment and revoke course enrollment' })
  refundStudentPayment(
    @CurrentUser() user: AuthenticatedUser,
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
    @Body() dto: RefundPaymentDto,
  ) {
    return this.billingService.refundStudentPayment(
      this.tenantIdOf(user),
      user.userId,
      paymentId,
      dto,
    );
  }

  // ---------------- RAZORPAY WEBHOOK ----------------

  @Public()
  @Post('webhooks/razorpay')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verified Razorpay webhook endpoint' })
  razorpayWebhook(
    @Req() req: Request,
    @Headers('x-razorpay-signature') signature = '',
    @Body() body: Record<string, unknown>,
  ) {
    const rawBody = JSON.stringify(body);
    return this.billingService.handleRazorpayWebhook(rawBody, signature, body);
  }
}

