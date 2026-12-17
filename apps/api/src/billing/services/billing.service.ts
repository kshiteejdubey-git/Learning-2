import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  BillingCycle,
  DiscountType,
  EnrollmentStatus,
  NotificationChannel,
  OrderStatus,
  PaymentStatus,
  SubscriptionStatus,
} from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateSaasSubscriptionDto,
  CreateStudentOrderDto,
  RefundPaymentDto,
  VerifyRazorpayPaymentDto,
} from '../dto/billing.dto';
import { RazorpayService } from './razorpay.service';

@Injectable()
export class BillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly razorpay: RazorpayService,
  ) {}

  // ============================================================================
  // 1. PLATFORM SAAS SUBSCRIPTION BILLING (Institute -> LMS SaaS Company)
  // ============================================================================

  async listSaasPlans() {
    return this.prisma.withTenantContext(
      null,
      (tx) => tx.subscriptionPlan.findMany({ where: { isActive: true }, orderBy: { monthlyPricePaise: 'asc' } }),
      { bypassRls: true },
    );
  }

  async subscribeInstitute(tenantId: string, dto: CreateSaasSubscriptionDto) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const plan = await tx.subscriptionPlan.findUnique({ where: { tier: dto.planTier } });
      if (!plan) throw new NotFoundException('Subscription plan not found');

      const baseAmount =
        dto.billingCycle === BillingCycle.MONTHLY ? plan.monthlyPricePaise : plan.yearlyPricePaise;
      const taxPaise = Math.round(baseAmount * 0.18); // 18% GST
      const totalPaise = baseAmount + taxPaise;

      const now = new Date();
      const periodDays = dto.billingCycle === BillingCycle.MONTHLY ? 30 : 365;
      const periodEnd = new Date(now.getTime() + periodDays * 24 * 60 * 60 * 1000);

      const subscription = await tx.subscription.create({
        data: {
          tenantId,
          planTier: dto.planTier,
          billingCycle: dto.billingCycle,
          amountPaise: baseAmount,
          status: SubscriptionStatus.ACTIVE,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          maxStudents: plan.maxStudents,
          maxStorageGb: plan.maxStorageGb,
        },
      });

      const invoice = await tx.subscriptionInvoice.create({
        data: {
          tenantId,
          subscriptionId: subscription.id,
          invoiceNumber: `INV-SAAS-${Date.now()}-${randomUUID().slice(0, 5).toUpperCase()}`,
          amountPaise: baseAmount,
          taxPaise,
          totalPaise,
          status: 'PAID',
        },
      });

      return { subscription, invoice };
    });
  }

  async renewSubscription(tenantId: string, subscriptionId: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const sub = await tx.subscription.findFirst({ where: { id: subscriptionId, tenantId } });
      if (!sub) throw new NotFoundException('Subscription not found');

      const periodDays = sub.billingCycle === BillingCycle.MONTHLY ? 30 : 365;
      const newStart = sub.currentPeriodEnd > new Date() ? sub.currentPeriodEnd : new Date();
      const newEnd = new Date(newStart.getTime() + periodDays * 24 * 60 * 60 * 1000);

      const updated = await tx.subscription.update({
        where: { id: sub.id },
        data: {
          status: SubscriptionStatus.ACTIVE,
          currentPeriodStart: newStart,
          currentPeriodEnd: newEnd,
        },
      });

      const taxPaise = Math.round(sub.amountPaise * 0.18);
      const invoice = await tx.subscriptionInvoice.create({
        data: {
          tenantId,
          subscriptionId: sub.id,
          invoiceNumber: `INV-REN-${Date.now()}-${randomUUID().slice(0, 5).toUpperCase()}`,
          amountPaise: sub.amountPaise,
          taxPaise,
          totalPaise: sub.amountPaise + taxPaise,
          status: 'PAID',
        },
      });

      return { subscription: updated, invoice };
    });
  }

  async expireOverdueSubscriptions() {
    return this.prisma.withTenantContext(
      null,
      async (tx) => {
        const result = await tx.subscription.updateMany({
          where: {
            status: SubscriptionStatus.ACTIVE,
            currentPeriodEnd: { lt: new Date() },
          },
          data: { status: SubscriptionStatus.PAST_DUE },
        });
        return { expiredCount: result.count };
      },
      { bypassRls: true },
    );
  }

  async handleSaasFailedPayment(tenantId: string, subscriptionId: string, reason: string) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const sub = await tx.subscription.findFirst({ where: { id: subscriptionId, tenantId } });
      if (!sub) throw new NotFoundException('Subscription not found');

      await tx.subscription.update({
        where: { id: subscriptionId },
        data: { status: SubscriptionStatus.PAST_DUE },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          action: 'SAAS_PAYMENT_FAILED',
          entityType: 'Subscription',
          entityId: subscriptionId,
          newValues: { reason },
        },
      });

      const owners = await tx.user.findMany({
        where: { tenantId, deletedAt: null, role: { slug: { in: ['institute_owner', 'institute_admin'] } } },
        select: { id: true },
      });
      if (owners.length > 0) {
        await tx.notification.createMany({
          data: owners.map((o) => ({
            tenantId,
            userId: o.id,
            title: 'Subscription Payment Failed',
            body: `Your SaaS subscription renewal failed: ${reason}. Please update payment method.`,
            channel: NotificationChannel.IN_APP,
          })),
        });
      }

      return { status: SubscriptionStatus.PAST_DUE };
    });
  }

  async getInstituteSaasInvoices(tenantId: string) {
    return this.prisma.withTenantContext(tenantId, (tx) =>
      tx.subscriptionInvoice.findMany({
        where: { tenantId },
        include: { subscription: { select: { planTier: true, billingCycle: true, status: true } } },
        orderBy: { issuedAt: 'desc' },
      }),
    );
  }

  // ============================================================================
  // 2. INSTITUTE STUDENT PAYMENTS (Student -> Institute via Razorpay)
  // ============================================================================

  async createStudentCheckoutOrder(
    tenantId: string,
    userId: string,
    dto: CreateStudentOrderDto,
  ) {
    if (!dto.courseId && !dto.testId) {
      throw new BadRequestException('Either courseId or testId is required');
    }

    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const student = await tx.student.findFirst({ where: { tenantId, userId, deletedAt: null } });
      if (!student) throw new ForbiddenException('Student profile required');

      let grossAmountPaise = 0;
      if (dto.courseId) {
        const course = await tx.course.findFirst({
          where: { id: dto.courseId, tenantId, deletedAt: null, isPublished: true },
        });
        if (!course) throw new NotFoundException('Course not found');
        grossAmountPaise = course.discountPriceInPaise ?? course.priceInPaise;
      } else if (dto.testId) {
        const test = await tx.test.findFirst({
          where: { id: dto.testId, tenantId, deletedAt: null, isPublished: true },
        });
        if (!test) throw new NotFoundException('Test series not found');
        grossAmountPaise = 49900; // Default test-series price if standalone
      }

      let discountPaise = 0;
      let couponId: string | undefined;
      if (dto.couponCode) {
        const coupon = await tx.coupon.findFirst({
          where: {
            tenantId,
            code: dto.couponCode.trim().toUpperCase(),
            isActive: true,
            deletedAt: null,
          },
        });
        if (!coupon) throw new BadRequestException('Invalid coupon code');
        discountPaise =
          coupon.discountType === DiscountType.PERCENTAGE
            ? Math.round((grossAmountPaise * coupon.discountValue) / 100)
            : coupon.discountValue;
        couponId = coupon.id;
      }

      const netAmountPaise = Math.max(0, grossAmountPaise - discountPaise);
      const orderNumber = `ORD-${Date.now()}-${randomUUID().slice(0, 6).toUpperCase()}`;
      const rzpOrder = await this.razorpay.createOrder(netAmountPaise, 'INR', orderNumber);

      const order = await tx.order.create({
        data: {
          tenantId,
          studentId: student.id,
          courseId: dto.courseId,
          testId: dto.testId,
          couponId,
          orderNumber,
          grossAmountPaise,
          discountPaise,
          netAmountPaise,
          status: OrderStatus.PENDING,
          razorpayOrderId: rzpOrder.id,
        },
      });

      return { order, razorpayOrder: rzpOrder };
    });
  }

  async verifyStudentPayment(tenantId: string, userId: string, dto: VerifyRazorpayPaymentDto) {
    const valid = this.razorpay.verifyCheckoutSignature(
      dto.razorpayOrderId,
      dto.razorpayPaymentId,
      dto.razorpaySignature,
    );
    if (!valid) {
      throw new UnauthorizedException('Invalid Razorpay payment signature');
    }

    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const order = await tx.order.findFirst({
        where: { tenantId, razorpayOrderId: dto.razorpayOrderId },
      });
      if (!order) throw new NotFoundException('Order not found');

      if (order.status === OrderStatus.PAID) {
        return { verified: true, order };
      }

      await tx.order.update({ where: { id: order.id }, data: { status: OrderStatus.PAID } });

      const payment = await tx.payment.create({
        data: {
          tenantId,
          orderId: order.id,
          amountPaise: order.netAmountPaise,
          status: PaymentStatus.CAPTURED,
          method: 'RAZORPAY',
          razorpayPaymentId: dto.razorpayPaymentId,
          razorpaySignature: dto.razorpaySignature,
          paidAt: new Date(),
        },
      });

      if (order.courseId) {
        const course = await tx.course.findUnique({ where: { id: order.courseId } });
        const expiresAt = new Date(
          Date.now() + (course?.validityDays ?? 365) * 24 * 60 * 60 * 1000,
        );
        await tx.enrollment.upsert({
          where: {
            tenantId_studentId_courseId: {
              tenantId,
              studentId: order.studentId,
              courseId: order.courseId,
            },
          },
          update: { status: EnrollmentStatus.ACTIVE, orderId: order.id, expiresAt },
          create: {
            tenantId,
            studentId: order.studentId,
            courseId: order.courseId,
            orderId: order.id,
            status: EnrollmentStatus.ACTIVE,
            expiresAt,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId,
          actorUserId: userId,
          action: 'STUDENT_PAYMENT_VERIFIED',
          entityType: 'Payment',
          entityId: payment.id,
          newValues: { orderId: order.id, amountPaise: order.netAmountPaise },
        },
      });

      return { verified: true, order, payment };
    });
  }

  async refundStudentPayment(
    tenantId: string,
    actorUserId: string,
    paymentId: string,
    dto: RefundPaymentDto,
  ) {
    return this.prisma.withTenantContext(tenantId, async (tx) => {
      const payment = await tx.payment.findFirst({
        where: { id: paymentId, tenantId },
        include: { order: true },
      });
      if (!payment) throw new NotFoundException('Payment not found');
      if (payment.status === PaymentStatus.REFUNDED) {
        throw new BadRequestException('Payment has already been refunded');
      }

      const updatedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: { status: PaymentStatus.REFUNDED },
      });

      await tx.order.update({
        where: { id: payment.orderId },
        data: { status: OrderStatus.REFUNDED },
      });

      if (payment.order.courseId) {
        await tx.enrollment.updateMany({
          where: { tenantId, orderId: payment.orderId },
          data: { status: EnrollmentStatus.REVOKED },
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId,
          actorUserId,
          action: 'STUDENT_PAYMENT_REFUNDED',
          entityType: 'Payment',
          entityId: payment.id,
          newValues: { reason: dto.reason ?? 'Refunded by institute admin' },
        },
      });

      return updatedPayment;
    });
  }

  async handleRazorpayWebhook(rawBody: string, signature: string, payload: Record<string, unknown>) {
    if (!this.razorpay.verifyWebhookSignature(rawBody, signature)) {
      throw new UnauthorizedException('Invalid Razorpay webhook signature');
    }
    return { received: true, event: payload.event ?? 'unknown' };
  }
}

