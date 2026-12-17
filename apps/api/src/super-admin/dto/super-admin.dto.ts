import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  DomainSslStatus,
  InstituteStatus,
  PlanType,
  SubscriptionPlanTier,
  SubscriptionStatus,
  TicketPriority,
  TicketStatus,
} from '@prisma/client';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class PaginationQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 10;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  filter?: string;
}

export class CreateInstituteDto {
  @ApiProperty({ example: 'Allen Chemistry Hub' })
  @IsString()
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: 'allen-chemistry' })
  @IsString()
  @Matches(/^[a-z0-9-]+$/)
  slug!: string;

  @ApiProperty({ example: 'admin@allenchemistry.com' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({ example: '+919876543210' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ enum: PlanType, default: PlanType.SAAS })
  @IsEnum(PlanType)
  planType!: PlanType;
}

export class UpdateInstituteStatusDto {
  @ApiProperty({ enum: InstituteStatus })
  @IsEnum(InstituteStatus)
  status!: InstituteStatus;
}

export class UpsertSubscriptionPlanDto {
  @ApiProperty({ enum: SubscriptionPlanTier })
  @IsEnum(SubscriptionPlanTier)
  tier!: SubscriptionPlanTier;

  @ApiProperty({ example: 'White Label Pro' })
  @IsString()
  @MaxLength(80)
  name!: string;

  @ApiProperty({ example: 999900 })
  @IsInt()
  @Min(0)
  monthlyPricePaise!: number;

  @ApiProperty({ example: 9999000 })
  @IsInt()
  @Min(0)
  yearlyPricePaise!: number;

  @ApiProperty({ example: 5000 })
  @IsInt()
  @Min(1)
  maxStudents!: number;

  @ApiProperty({ example: 500 })
  @IsInt()
  @Min(1)
  maxStorageGb!: number;

  @ApiProperty({ default: false })
  @IsBoolean()
  whiteLabelIncluded!: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateSubscriptionStatusDto {
  @ApiProperty({ enum: SubscriptionStatus })
  @IsEnum(SubscriptionStatus)
  status!: SubscriptionStatus;
}

export class UpdateTicketDto {
  @ApiPropertyOptional({ enum: TicketStatus })
  @IsOptional()
  @IsEnum(TicketStatus)
  status?: TicketStatus;

  @ApiPropertyOptional({ enum: TicketPriority })
  @IsOptional()
  @IsEnum(TicketPriority)
  priority?: TicketPriority;
}

export class UpdateDomainStatusDto {
  @ApiProperty({ enum: DomainSslStatus })
  @IsEnum(DomainSslStatus)
  sslStatus!: DomainSslStatus;
}

export class ToggleWhiteLabelPublishDto {
  @ApiProperty()
  @IsBoolean()
  isPublished!: boolean;
}

export class BroadcastNotificationDto {
  @ApiProperty({ example: 'Scheduled Maintenance Window' })
  @IsString()
  @MaxLength(120)
  title!: string;

  @ApiProperty({ example: 'Platform upgrade scheduled for Sunday 2:00 AM IST.' })
  @IsString()
  @MaxLength(500)
  body!: string;
}

export class UpdatePlatformSettingsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  platformName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  supportEmail?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(90)
  defaultTrialDays?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(50)
  @Max(10240)
  maxVideoUploadMb?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  maintenanceMode?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  allowSelfRegistration?: boolean;
}
