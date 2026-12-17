import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class StudentRegisterDto {
  @ApiProperty({ example: 'Aarav Sharma' })
  @IsString()
  @MaxLength(120)
  fullName!: string;

  @ApiProperty({ example: 'aarav.new@naushadchemistry.local' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({ example: '+919876543211' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiProperty({ example: 'StrongPass@2026' })
  @IsString()
  @MinLength(8)
  password!: string;

  @ApiPropertyOptional({ example: 'naushad-chemistry' })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9-]+$/)
  instituteSlug?: string;

  @ApiPropertyOptional({ example: 'JEE Advanced' })
  @IsOptional()
  @IsString()
  targetExam?: string;
}

export class EnrollCourseDto {
  @ApiPropertyOptional({ example: 'NAUSHAD20' })
  @IsOptional()
  @IsString()
  couponCode?: string;

  @ApiPropertyOptional({ example: 'pay_razorpay_demo_123' })
  @IsOptional()
  @IsString()
  paymentReference?: string;
}

export class UpdateLessonProgressDto {
  @ApiProperty({ example: 420 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  watchedSeconds!: number;

  @ApiProperty({ example: true })
  @IsBoolean()
  completed!: boolean;
}

export class SubmitTestDto {
  @ApiProperty({ description: 'Map of questionId -> selected optionId' })
  @IsObject()
  answers!: Record<string, string>;
}

export class UpdateStudentProfileDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  fullName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  batchName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  targetExam?: string;
}

