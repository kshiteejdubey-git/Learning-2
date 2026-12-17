import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  InstituteStatus,
  LoginMethod,
  OtpChannel,
  OtpPurpose,
} from '@prisma/client';
import { randomUUID } from 'crypto';
import { AuthenticatedUser, UserRole } from '@lms/types';
import { AppLoggerService } from '../../common/logger/app-logger.service';
import { PrismaService } from '../../prisma/prisma.service';
import {
  EmailLoginDto,
  ForgotPasswordDto,
  RequestOtpDto,
  ResetPasswordDto,
  SuspendUserDto,
  VerifyOtpDto,
} from '../dto/auth.dto';
import {
  generateNumericOtp,
  generateOpaqueToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from '../utils/password.util';
import { TenantResolverService } from './tenant-resolver.service';

export interface RequestMeta {
  host?: string;
  ipAddress?: string;
  userAgent?: string;
}

export interface AuthTokenResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
  user: {
    id: string;
    tenantId: string | null;
    email: string | null;
    phone: string | null;
    fullName: string;
    role: string;
    permissions: string[];
  };
}

@Injectable()
export class AuthService {
  private readonly accessSecret: string;
  private readonly accessExpiresIn: string;
  private readonly refreshTtlDays = 30;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly tenantResolver: TenantResolverService,
    private readonly logger: AppLoggerService,
  ) {
    this.accessSecret =
      this.configService.get<string>('JWT_ACCESS_SECRET') ??
      'dev_only_fallback_secret_change_in_prod_32chars';
    this.accessExpiresIn = this.configService.get<string>('JWT_ACCESS_EXPIRES_IN', '15m');
  }

  async loginWithEmail(dto: EmailLoginDto, meta: RequestMeta): Promise<AuthTokenResponse> {
    const tenant = await this.tenantResolver.resolveTenant({
      host: meta.host,
      instituteSlug: dto.instituteSlug,
      required: Boolean(dto.instituteSlug),
    });

    const tenantId = tenant?.id ?? null;
    const email = dto.email.trim().toLowerCase();

    const user = await this.prisma.user.findFirst({
      where: {
        tenantId,
        email,
        deletedAt: null,
      },
      include: {
        role: {
          include: {
            permissions: {
              include: { permission: true },
            },
          },
        },
        institute: { select: { status: true } },
      },
    });

    if (!user || !verifyPassword(dto.password, user.passwordHash)) {
      await this.recordLoginHistory({
        tenantId,
        userId: user?.id ?? null,
        identifier: email,
        loginMethod: LoginMethod.EMAIL_PASSWORD,
        success: false,
        failureReason: 'Invalid credentials',
        meta,
        deviceId: dto.deviceId,
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    this.assertUserCanAuthenticate(user);

    await this.recordLoginHistory({
      tenantId: user.tenantId,
      userId: user.id,
      identifier: email,
      loginMethod: LoginMethod.EMAIL_PASSWORD,
      success: true,
      meta,
      deviceId: dto.deviceId,
    });

    return this.createSessionAndTokens(user, meta, dto.deviceId);
  }

  async requestMobileOtp(
    dto: RequestOtpDto,
    meta: RequestMeta,
  ): Promise<{ message: string; expiresInSeconds: number }> {
    const tenant = await this.tenantResolver.resolveTenant({
      host: meta.host,
      instituteSlug: dto.instituteSlug,
      required: Boolean(dto.instituteSlug),
    });

    const tenantId = tenant?.id ?? null;
    const phone = dto.phone.trim();

    const user = await this.prisma.user.findFirst({
      where: { tenantId, phone, deletedAt: null },
      select: { id: true, isActive: true, isSuspended: true },
    });

    if (!user) {
      // Do not leak user existence; return generic response
      return { message: 'If this number is registered, an OTP has been sent.', expiresInSeconds: 300 };
    }

    if (user.isSuspended || !user.isActive) {
      throw new ForbiddenException('Account is suspended or inactive');
    }

    const otp = generateNumericOtp(6);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await this.prisma.otpVerification.create({
      data: {
        tenantId,
        target: phone,
        channel: OtpChannel.PHONE_SMS,
        purpose: OtpPurpose.LOGIN,
        otpHash: hashToken(otp),
        expiresAt,
      },
    });

    if (process.env.NODE_ENV !== 'production') {
      this.logger.debug(`[DEV OTP] Phone=${phone} OTP=${otp}`, 'AuthService');
    }

    return { message: 'If this number is registered, an OTP has been sent.', expiresInSeconds: 300 };
  }

  async verifyMobileOtp(dto: VerifyOtpDto, meta: RequestMeta): Promise<AuthTokenResponse> {
    const tenant = await this.tenantResolver.resolveTenant({
      host: meta.host,
      instituteSlug: dto.instituteSlug,
      required: Boolean(dto.instituteSlug),
    });

    const tenantId = tenant?.id ?? null;
    const phone = dto.phone.trim();

    const otpRecord = await this.prisma.otpVerification.findFirst({
      where: {
        tenantId,
        target: phone,
        purpose: OtpPurpose.LOGIN,
        consumedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!otpRecord || otpRecord.expiresAt < new Date()) {
      await this.recordLoginHistory({
        tenantId,
        userId: null,
        identifier: phone,
        loginMethod: LoginMethod.MOBILE_OTP,
        success: false,
        failureReason: 'OTP expired or not found',
        meta,
        deviceId: dto.deviceId,
      });
      throw new UnauthorizedException('OTP is invalid or has expired');
    }

    if (otpRecord.attempts >= otpRecord.maxAttempts) {
      throw new UnauthorizedException('Maximum OTP verification attempts exceeded');
    }

    if (otpRecord.otpHash !== hashToken(dto.otp)) {
      await this.prisma.otpVerification.update({
        where: { id: otpRecord.id },
        data: { attempts: { increment: 1 } },
      });
      throw new UnauthorizedException('Invalid OTP code');
    }

    await this.prisma.otpVerification.update({
      where: { id: otpRecord.id },
      data: { consumedAt: new Date() },
    });

    const user = await this.prisma.user.findFirst({
      where: { tenantId, phone, deletedAt: null },
      include: {
        role: {
          include: {
            permissions: { include: { permission: true } },
          },
        },
        institute: { select: { status: true } },
      },
    });

    if (!user) {
      throw new UnauthorizedException('User account not found');
    }

    this.assertUserCanAuthenticate(user);

    await this.recordLoginHistory({
      tenantId: user.tenantId,
      userId: user.id,
      identifier: phone,
      loginMethod: LoginMethod.MOBILE_OTP,
      success: true,
      meta,
      deviceId: dto.deviceId,
    });

    return this.createSessionAndTokens(user, meta, dto.deviceId);
  }

  async refreshTokens(rawRefreshToken: string, meta: RequestMeta): Promise<AuthTokenResponse> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token is required');
    }

    const tokenHash = hashToken(rawRefreshToken);
    const session = await this.prisma.userSession.findFirst({
      where: { refreshTokenHash: tokenHash },
      include: {
        user: {
          include: {
            role: {
              include: {
                permissions: { include: { permission: true } },
              },
            },
            institute: { select: { status: true } },
          },
        },
      },
    });

    if (!session) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Reuse detection: if an already-rotated token is replayed, revoke the entire token family
    if (session.revokedAt !== null) {
      await this.prisma.userSession.updateMany({
        where: { tokenFamily: session.tokenFamily, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      this.logger.warn(
        `Refresh token reuse detected for userId=${session.userId}, family=${session.tokenFamily}`,
        'AuthService',
      );
      throw new UnauthorizedException('Refresh token reuse detected. Please log in again.');
    }

    if (session.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token has expired');
    }

    this.assertUserCanAuthenticate(session.user);

    const newRefreshToken = generateOpaqueToken();
    const newSessionId = randomUUID();
    const expiresAt = new Date(Date.now() + this.refreshTtlDays * 24 * 60 * 60 * 1000);

    await this.prisma.$transaction(async (tx) => {
      await tx.userSession.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });
      await tx.userSession.create({
        data: {
          id: newSessionId,
          tenantId: session.user.tenantId,
          userId: session.user.id,
          tokenFamily: session.tokenFamily,
          refreshTokenHash: hashToken(newRefreshToken),
          deviceId: session.deviceId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          expiresAt,
        },
      });
    });

    return this.buildAuthResponse(session.user, newSessionId, newRefreshToken);
  }

  async logout(userId: string, sessionId: string): Promise<{ message: string }> {
    await this.prisma.userSession.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { message: 'Logged out successfully' };
  }

  async logoutAllDevices(userId: string): Promise<{ revokedSessions: number }> {
    const result = await this.prisma.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { revokedSessions: result.count };
  }

  async forgotPassword(
    dto: ForgotPasswordDto,
    meta: RequestMeta,
  ): Promise<{ message: string }> {
    const tenant = await this.tenantResolver.resolveTenant({
      host: meta.host,
      instituteSlug: dto.instituteSlug,
      required: Boolean(dto.instituteSlug),
    });

    const tenantId = tenant?.id ?? null;
    const email = dto.email.trim().toLowerCase();

    const user = await this.prisma.user.findFirst({
      where: { tenantId, email, deletedAt: null },
      select: { id: true, isSuspended: true, isActive: true },
    });

    if (user && !user.isSuspended && user.isActive) {
      const otp = generateNumericOtp(6);
      await this.prisma.otpVerification.create({
        data: {
          tenantId,
          target: email,
          channel: OtpChannel.EMAIL,
          purpose: OtpPurpose.PASSWORD_RESET,
          otpHash: hashToken(otp),
          expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        },
      });

      if (process.env.NODE_ENV !== 'production') {
        this.logger.debug(`[DEV RESET OTP] Email=${email} OTP=${otp}`, 'AuthService');
      }
    }

    return { message: 'If an account exists for that email, a password reset code has been sent.' };
  }

  async resetPassword(dto: ResetPasswordDto, meta: RequestMeta): Promise<{ message: string }> {
    const tenant = await this.tenantResolver.resolveTenant({
      host: meta.host,
      instituteSlug: dto.instituteSlug,
      required: Boolean(dto.instituteSlug),
    });

    const tenantId = tenant?.id ?? null;
    const email = dto.email.trim().toLowerCase();

    const otpRecord = await this.prisma.otpVerification.findFirst({
      where: {
        tenantId,
        target: email,
        purpose: OtpPurpose.PASSWORD_RESET,
        consumedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!otpRecord || otpRecord.expiresAt < new Date() || otpRecord.attempts >= otpRecord.maxAttempts) {
      throw new BadRequestException('Invalid or expired password reset code');
    }

    if (otpRecord.otpHash !== hashToken(dto.otp)) {
      await this.prisma.otpVerification.update({
        where: { id: otpRecord.id },
        data: { attempts: { increment: 1 } },
      });
      throw new BadRequestException('Invalid password reset code');
    }

    const user = await this.prisma.user.findFirst({
      where: { tenantId, email, deletedAt: null },
      select: { id: true },
    });

    if (!user) {
      throw new BadRequestException('User account not found');
    }

    const newHash = hashPassword(dto.newPassword);

    await this.prisma.$transaction(async (tx) => {
      await tx.otpVerification.update({
        where: { id: otpRecord.id },
        data: { consumedAt: new Date() },
      });
      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash: newHash },
      });
      await tx.userSession.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    return { message: 'Password has been reset successfully. Please log in again.' };
  }

  async setAccountSuspension(
    actor: AuthenticatedUser,
    targetUserId: string,
    dto: SuspendUserDto,
  ): Promise<{ userId: string; isSuspended: boolean }> {
    if (actor.userId === targetUserId) {
      throw new BadRequestException('You cannot suspend your own account');
    }

    const target = await this.prisma.user.findFirst({
      where: { id: targetUserId, deletedAt: null },
      include: { role: true },
    });

    if (!target) {
      throw new BadRequestException('Target user not found');
    }

    const isSuperAdmin = actor.roleSlug.toUpperCase() === UserRole.SUPER_ADMIN;
    if (!isSuperAdmin && target.tenantId !== actor.tenantId) {
      throw new ForbiddenException('Cross-tenant user management is prohibited');
    }

    if (!isSuperAdmin && target.role.slug.toUpperCase() === UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Insufficient privileges to modify this user');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: target.id },
        data: {
          isSuspended: dto.suspended,
          suspendedReason: dto.suspended ? (dto.reason ?? 'Suspended by administrator') : null,
        },
      });

      if (dto.suspended) {
        await tx.userSession.updateMany({
          where: { userId: target.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      await tx.auditLog.create({
        data: {
          tenantId: target.tenantId,
          actorUserId: actor.userId,
          action: dto.suspended ? 'USER_SUSPENDED' : 'USER_UNSUSPENDED',
          entityType: 'User',
          entityId: target.id,
          newValues: { isSuspended: dto.suspended, reason: dto.reason ?? null },
        },
      });
    });

    return { userId: target.id, isSuspended: dto.suspended };
  }

  async getLoginHistory(actor: AuthenticatedUser, limit = 25) {
    const safeLimit = Math.min(Math.max(limit, 1), 100);
    const isAdmin = [
      UserRole.SUPER_ADMIN,
      UserRole.INSTITUTE_OWNER,
      UserRole.INSTITUTE_ADMIN,
    ].includes(actor.roleSlug.toUpperCase() as UserRole);

    return this.prisma.loginHistory.findMany({
      where: isAdmin
        ? actor.roleSlug.toUpperCase() === UserRole.SUPER_ADMIN
          ? {}
          : { tenantId: actor.tenantId }
        : { tenantId: actor.tenantId, userId: actor.userId },
      orderBy: { createdAt: 'desc' },
      take: safeLimit,
    });
  }

  private assertUserCanAuthenticate(user: {
    isActive: boolean;
    isSuspended: boolean;
    suspendedReason: string | null;
    institute?: { status: InstituteStatus } | null;
  }): void {
    if (user.isSuspended) {
      throw new ForbiddenException(
        user.suspendedReason ? `Account suspended: ${user.suspendedReason}` : 'Account is suspended',
      );
    }
    if (!user.isActive) {
      throw new ForbiddenException('Account is inactive');
    }
    if (
      user.institute &&
      (user.institute.status === InstituteStatus.SUSPENDED ||
        user.institute.status === InstituteStatus.CANCELLED)
    ) {
      throw new ForbiddenException('Institute account is suspended');
    }
  }

  private async createSessionAndTokens(
    user: {
      id: string;
      tenantId: string | null;
      email: string | null;
      phone: string | null;
      fullName: string;
      role: {
        slug: string;
        permissions: Array<{ permission: { code: string } }>;
      };
    },
    meta: RequestMeta,
    deviceId?: string,
  ): Promise<AuthTokenResponse> {
    const refreshToken = generateOpaqueToken();
    const sessionId = randomUUID();
    const tokenFamily = randomUUID();
    const expiresAt = new Date(Date.now() + this.refreshTtlDays * 24 * 60 * 60 * 1000);

    await this.prisma.$transaction(async (tx) => {
      // Enforce single-device login for students: revoke any existing active sessions
      if (user.role.slug.toLowerCase() === 'student') {
        await tx.userSession.updateMany({
          where: { userId: user.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      await tx.userSession.create({
        data: {
          id: sessionId,
          tenantId: user.tenantId,
          userId: user.id,
          tokenFamily,
          refreshTokenHash: hashToken(refreshToken),
          deviceId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          expiresAt,
        },
      });
      await tx.user.update({
        where: { id: user.id },
        data: { lastLoginAt: new Date() },
      });
    });

    return this.buildAuthResponse(user, sessionId, refreshToken);
  }

  private async buildAuthResponse(
    user: {
      id: string;
      tenantId: string | null;
      email: string | null;
      phone: string | null;
      fullName: string;
      role: {
        slug: string;
        permissions: Array<{ permission: { code: string } }>;
      };
    },
    sessionId: string,
    refreshToken: string,
  ): Promise<AuthTokenResponse> {
    const permissions = user.role.permissions.map((rp) => rp.permission.code);
    const payload: Omit<AuthenticatedUser, 'userId'> & { sub: string } = {
      sub: user.id,
      tenantId: user.tenantId,
      roleSlug: user.role.slug.toUpperCase(),
      permissions,
      sessionId,
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      secret: this.accessSecret,
      expiresIn: this.accessExpiresIn as `${number}${'s' | 'm' | 'h' | 'd'}` | number,
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: this.accessExpiresIn,
      user: {
        id: user.id,
        tenantId: user.tenantId,
        email: user.email,
        phone: user.phone,
        fullName: user.fullName,
        role: user.role.slug.toUpperCase(),
        permissions,
      },
    };
  }

  private async recordLoginHistory(input: {
    tenantId: string | null;
    userId: string | null;
    identifier: string;
    loginMethod: LoginMethod;
    success: boolean;
    failureReason?: string;
    meta: RequestMeta;
    deviceId?: string;
  }): Promise<void> {
    await this.prisma.loginHistory.create({
      data: {
        tenantId: input.tenantId,
        userId: input.userId,
        identifier: input.identifier,
        loginMethod: input.loginMethod,
        success: input.success,
        failureReason: input.failureReason,
        ipAddress: input.meta.ipAddress,
        userAgent: input.meta.userAgent,
        deviceId: input.deviceId,
      },
    });
  }
}

