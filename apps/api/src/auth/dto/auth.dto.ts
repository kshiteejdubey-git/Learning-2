import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class EmailLoginDto {
  @ApiProperty({ example: 'student1@naushadchemistry.local' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'ChangeMeOnFirstLogin!123' })
  @IsString()
  @MinLength(6)
  @MaxLength(128)
  password!: string;

  @ApiPropertyOptional({
    example: 'naushad-chemistry',
    description: 'Institute slug (resolved server-side; omit for Super Admin or custom domain)',
  })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9-]+$/)
  instituteSlug?: string;

  @ApiPropertyOptional({ example: 'android-pixel-8-001' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  deviceId?: string;
}

export class RequestOtpDto {
  @ApiProperty({ example: '+919876500002' })
  @IsString()
  @Matches(/^\+?[1-9]\d{7,14}$/, { message: 'Phone number must be valid E.164 format' })
  phone!: string;

  @ApiPropertyOptional({ example: 'naushad-chemistry' })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9-]+$/)
  instituteSlug?: string;
}

export class VerifyOtpDto {
  @ApiProperty({ example: '+919876500002' })
  @IsString()
  @Matches(/^\+?[1-9]\d{7,14}$/, { message: 'Phone number must be valid E.164 format' })
  phone!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Matches(/^\d{6}$/, { message: 'OTP must be a 6-digit code' })
  otp!: string;

  @ApiPropertyOptional({ example: 'naushad-chemistry' })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9-]+$/)
  instituteSlug?: string;

  @ApiPropertyOptional({ example: 'android-pixel-8-001' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  deviceId?: string;
}

export class RefreshTokenDto {
  @ApiPropertyOptional({
    description: 'Refresh token (optional if sent via httpOnly cookie)',
  })
  @IsOptional()
  @IsString()
  @MinLength(20)
  refreshToken?: string;
}

export class ForgotPasswordDto {
  @ApiProperty({ example: 'student1@naushadchemistry.local' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({ example: 'naushad-chemistry' })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9-]+$/)
  instituteSlug?: string;
}

export class ResetPasswordDto {
  @ApiProperty({ example: 'student1@naushadchemistry.local' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Matches(/^\d{6}$/, { message: 'Reset OTP must be 6 digits' })
  otp!: string;

  @ApiProperty({ example: 'NewStrongPass!2026' })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  newPassword!: string;

  @ApiPropertyOptional({ example: 'naushad-chemistry' })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9-]+$/)
  instituteSlug?: string;
}

export class SuspendUserDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  suspended!: boolean;

  @ApiPropertyOptional({ example: 'Violation of content piracy policy' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}

