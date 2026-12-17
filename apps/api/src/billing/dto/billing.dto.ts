import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { BillingCycle, SubscriptionPlanTier } from '@prisma/client';
import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

export class CreateSaasSubscriptionDto {
  @ApiProperty({ enum: SubscriptionPlanTier })
  @IsEnum(SubscriptionPlanTier)
  planTier!: SubscriptionPlanTier;

  @ApiProperty({ enum: BillingCycle })
  @IsEnum(BillingCycle)
  billingCycle!: BillingCycle;
}

export class CreateStudentOrderDto {
  @ApiPropertyOptional({ description: 'Course UUID (provide either courseId or testId)' })
  @IsOptional()
  @IsUUID()
  courseId?: string;

  @ApiPropertyOptional({ description: 'Test Series UUID (provide either courseId or testId)' })
  @IsOptional()
  @IsUUID()
  testId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  couponCode?: string;
}

export class VerifyRazorpayPaymentDto {
  @ApiProperty()
  @IsString()
  razorpayOrderId!: string;

  @ApiProperty()
  @IsString()
  razorpayPaymentId!: string;

  @ApiProperty()
  @IsString()
  razorpaySignature!: string;
}

export class RefundPaymentDto {
  @ApiPropertyOptional({ example: 'Student requested cancellation within 7 days' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}

