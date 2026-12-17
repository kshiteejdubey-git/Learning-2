import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import {
  BillingCycle,
  InstituteStatus,
  OrderStatus,
  PaymentStatus,
  SubscriptionPlanTier,
  SubscriptionStatus,
} from '@prisma/client';
import cookieParser from 'cookie-parser';
import { createHmac } from 'crypto';
import request from 'supertest';
import { AuthModule } from '../src/auth/auth.module';
import { hashPassword } from '../src/auth/utils/password.util';
import { BillingModule } from '../src/billing/billing.module';
import { LoggerModule } from '../src/common/logger/logger.module';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Billing, Razorpay HMAC & Subscription Integration', () => {
  let app: INestApplication;
  const tenantId = '11111111-1111-4111-8111-111111111111';
  const courseId = '22222222-2222-4222-8222-222222222222';
  const testId = '33333333-3333-4333-8333-333333333333';
  const ownerId = '44444444-4444-4444-8444-444444444444';
  const stuId = '55555555-5555-4555-8555-555555555555';
  const pass = 'BillingPass@2026';
  const rzpSecret = 'rzp_test_secret_key_for_hmac';
  const rzpWebhookSecret = 'rzp_webhook_secret_key';

  beforeEach(async () => {
    process.env.RAZORPAY_KEY_SECRET = rzpSecret;
    process.env.RAZORPAY_WEBHOOK_SECRET = rzpWebhookSecret;

    const passHash = hashPassword(pass);
    const users = [
      {
        id: ownerId,
        tenantId,
        email: 'owner@naushad.local',
        fullName: 'Naushad Owner',
        passwordHash: passHash,
        isActive: true,
        isSuspended: false,
        suspendedReason: null,
        deletedAt: null,
        institute: { status: InstituteStatus.ACTIVE },
        role: { slug: 'institute_owner', permissions: [{ permission: { code: 'institute:manage' } }] },
      },
      {
        id: stuId,
        tenantId,
        email: 'student@naushad.local',
        fullName: 'Aarav',
        passwordHash: passHash,
        isActive: true,
        isSuspended: false,
        suspendedReason: null,
        deletedAt: null,
        institute: { status: InstituteStatus.ACTIVE },
        role: { slug: 'student', permissions: [{ permission: { code: 'course:read' } }] },
      },
    ];
    const sessions: any[] = [];
    const subscriptions: any[] = [];
    const invoices: any[] = [];
    const orders: any[] = [];
    const payments: any[] = [];
    const enrollments: any[] = [];

    const prismaMock: any = {
      institute: {
        findFirst: jest.fn(async ({ where }: any) =>
          where.slug === 'naushad-chemistry' ? { id: tenantId, slug: 'naushad-chemistry', name: 'Naushad', status: InstituteStatus.ACTIVE } : null,
        ),
      },
      domain: { findUnique: jest.fn(async () => null) },
      user: {
        findFirst: jest.fn(async ({ where }: any) => users.find((u) => u.tenantId === where.tenantId && u.email === where.email) ?? null),
        update: jest.fn(async () => ({})),
      },
      student: {
        findFirst: jest.fn(async ({ where }: any) => (where.userId === stuId ? { id: 'stu-1', tenantId, userId: stuId } : null)),
      },
      userSession: {
        create: jest.fn(async ({ data }: any) => {
          const s = { ...data, revokedAt: null };
          sessions.push(s);
          return s;
        }),
        findUnique: jest.fn(async ({ where }: any) => {
          const s = sessions.find((i) => i.id === where.id);
          return s ? { ...s, user: users.find((u) => u.id === s.userId) } : null;
        }),
      },
      loginHistory: { create: jest.fn(async () => ({})) },
      subscriptionPlan: {
        findMany: jest.fn(async () => [{ tier: SubscriptionPlanTier.WHITE_LABEL_PRO, monthlyPricePaise: 999900, yearlyPricePaise: 9999000, maxStudents: 5000, maxStorageGb: 500 }]),
        findUnique: jest.fn(async () => ({ tier: SubscriptionPlanTier.WHITE_LABEL_PRO, monthlyPricePaise: 999900, yearlyPricePaise: 9999000, maxStudents: 5000, maxStorageGb: 500 })),
      },
      subscription: {
        create: jest.fn(async ({ data }: any) => {
          const sub = { id: '66666666-6666-4666-8666-666666666666', ...data };
          subscriptions.push(sub);
          return sub;
        }),
        findFirst: jest.fn(async ({ where }: any) => subscriptions.find((s) => s.id === where.id && s.tenantId === where.tenantId) ?? null),
        update: jest.fn(async ({ where, data }: any) => {
          const sub = subscriptions.find((s) => s.id === where.id);
          if (sub) Object.assign(sub, data);
          return sub;
        }),
      },
      subscriptionInvoice: {
        create: jest.fn(async ({ data }: any) => {
          const inv = { id: `inv-${invoices.length + 1}`, ...data, issuedAt: new Date() };
          invoices.push(inv);
          return inv;
        }),
        findMany: jest.fn(async () => invoices),
      },
      course: {
        findFirst: jest.fn(async ({ where }: any) => (where.id === courseId ? { id: courseId, priceInPaise: 500000, discountPriceInPaise: 400000, validityDays: 365 } : null)),
        findUnique: jest.fn(async () => ({ id: courseId, validityDays: 365 })),
      },
      test: {
        findFirst: jest.fn(async ({ where }: any) => (where.id === testId ? { id: testId } : null)),
      },
      order: {
        create: jest.fn(async ({ data }: any) => {
          const o = { id: `ord-${orders.length + 1}`, ...data };
          orders.push(o);
          return o;
        }),
        findFirst: jest.fn(async ({ where }: any) => orders.find((o) => o.razorpayOrderId === where.razorpayOrderId && o.tenantId === where.tenantId) ?? null),
        update: jest.fn(async ({ where, data }: any) => {
          const o = orders.find((item) => item.id === where.id);
          if (o) Object.assign(o, data);
          return o;
        }),
      },
      payment: {
        create: jest.fn(async ({ data }: any) => {
          const p = { id: '77777777-7777-4777-8777-777777777777', ...data };
          payments.push(p);
          return p;
        }),
        findFirst: jest.fn(async ({ where }: any) => {
          const p = payments.find((item) => item.id === where.id && item.tenantId === where.tenantId);
          return p ? { ...p, order: orders.find((o) => o.id === p.orderId) } : null;
        }),
        update: jest.fn(async ({ where, data }: any) => {
          const p = payments.find((item) => item.id === where.id);
          if (p) Object.assign(p, data);
          return p;
        }),
      },
      enrollment: {
        upsert: jest.fn(async ({ create }: any) => {
          const e = { id: `enr-${enrollments.length + 1}`, ...create };
          enrollments.push(e);
          return e;
        }),
        updateMany: jest.fn(async ({ data }: any) => {
          enrollments.forEach((e) => Object.assign(e, data));
          return { count: enrollments.length };
        }),
      },
      auditLog: { create: jest.fn(async () => ({})) },
      withTenantContext: jest.fn(async (_tid: string | null, fn: (tx: any) => Promise<any>) => fn(prismaMock)),
      $transaction: jest.fn(async (cb: (tx: any) => Promise<any>) => cb(prismaMock)),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        ThrottlerModule.forRoot([{ ttl: 60000, limit: 100 }]),
        LoggerModule,
        PrismaModule,
        AuthModule,
        BillingModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });

  afterEach(async () => {
    delete process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    await app.close();
  });

  it('handles SaaS subscription + GST invoice + renewal, and student Razorpay HMAC verification + refund', async () => {
    const ownerLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/email')
      .send({ email: 'owner@naushad.local', password: pass, instituteSlug: 'naushad-chemistry' })
      .expect(200);
    const ownerToken = ownerLogin.body.accessToken;

    const stuLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login/email')
      .send({ email: 'student@naushad.local', password: pass, instituteSlug: 'naushad-chemistry' })
      .expect(200);
    const stuToken = stuLogin.body.accessToken;

    // 1. Platform SaaS Subscription (Annual) + 18% GST Invoice + Renewal
    const subRes = await request(app.getHttpServer())
      .post('/api/v1/billing/saas/subscribe')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ planTier: SubscriptionPlanTier.WHITE_LABEL_PRO, billingCycle: BillingCycle.YEARLY })
      .expect(201);

    expect(subRes.body.subscription.status).toBe(SubscriptionStatus.ACTIVE);
    expect(subRes.body.invoice.taxPaise).toBe(Math.round(9999000 * 0.18));

    await request(app.getHttpServer())
      .post(`/api/v1/billing/saas/subscriptions/${subRes.body.subscription.id}/renew`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(201);

    const invRes = await request(app.getHttpServer())
      .get('/api/v1/billing/saas/invoices')
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(invRes.body).toHaveLength(2);

    // 2. Student Course Checkout Order + HMAC Verification
    const orderRes = await request(app.getHttpServer())
      .post('/api/v1/billing/student/orders')
      .set('Authorization', `Bearer ${stuToken}`)
      .send({ courseId })
      .expect(201);

    const rzpOrderId = orderRes.body.razorpayOrder.id;
    const rzpPaymentId = 'pay_rzp_valid_123';

    // Tampered signature must be rejected (401)
    await request(app.getHttpServer())
      .post('/api/v1/billing/student/verify')
      .set('Authorization', `Bearer ${stuToken}`)
      .send({ razorpayOrderId: rzpOrderId, razorpayPaymentId: rzpPaymentId, razorpaySignature: 'tampered_sig' })
      .expect(401);

    // Valid HMAC-SHA256 signature succeeds
    const validSig = createHmac('sha256', rzpSecret)
      .update(`${rzpOrderId}|${rzpPaymentId}`)
      .digest('hex');

    const verifyRes = await request(app.getHttpServer())
      .post('/api/v1/billing/student/verify')
      .set('Authorization', `Bearer ${stuToken}`)
      .send({ razorpayOrderId: rzpOrderId, razorpayPaymentId: rzpPaymentId, razorpaySignature: validSig })
      .expect(200);

    expect(verifyRes.body.verified).toBe(true);
    expect(verifyRes.body.order.status).toBe(OrderStatus.PAID);

    // 3. Refund revokes enrollment & marks payment REFUNDED
    const refundRes = await request(app.getHttpServer())
      .post(`/api/v1/billing/student/payments/${verifyRes.body.payment.id}/refund`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ reason: 'Within 7-day refund window' })
      .expect(201);
    expect(refundRes.body.status).toBe(PaymentStatus.REFUNDED);

    // 4. Razorpay webhook signature check
    const whBody = { event: 'payment.captured' };
    const whSig = createHmac('sha256', rzpWebhookSecret).update(JSON.stringify(whBody)).digest('hex');
    await request(app.getHttpServer())
      .post('/api/v1/billing/webhooks/razorpay')
      .set('x-razorpay-signature', whSig)
      .send(whBody)
      .expect(200);
  });
});

