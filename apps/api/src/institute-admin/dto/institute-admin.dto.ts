import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsHexColor,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  DifficultyLevel,
  DiscountType,
  LessonType,
  LiveProvider,
  MaterialType,
  QuestionType,
} from '@prisma/client';

export class CreateStudentDto {
  @ApiProperty({ example: 'Aarav Sharma' })
  @IsString()
  @MaxLength(120)
  fullName!: string;

  @ApiPropertyOptional({ example: 'aarav@naushadchemistry.local' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ example: '+919876500010' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: 'NCC-2026-002' })
  @IsOptional()
  @IsString()
  rollNumber?: string;

  @ApiPropertyOptional({ example: 'JEE Target 2027' })
  @IsOptional()
  @IsString()
  batchName?: string;

  @ApiPropertyOptional({ example: 'JEE Advanced' })
  @IsOptional()
  @IsString()
  targetExam?: string;
}

export class UpdateStudentDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  fullName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  rollNumber?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  batchName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  targetExam?: string;
}

export class ImportStudentsCsvDto {
  @ApiProperty({ type: [CreateStudentDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateStudentDto)
  students!: CreateStudentDto[];
}

export class CreateTeacherDto {
  @ApiProperty({ example: 'Dr. Ritu Verma' })
  @IsString()
  @MaxLength(120)
  fullName!: string;

  @ApiProperty({ example: 'ritu@naushadchemistry.local' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: 'Ph.D. Physical Chemistry' })
  @IsOptional()
  @IsString()
  qualification?: string;

  @ApiPropertyOptional({ example: 'Thermodynamics & Electrochemistry' })
  @IsOptional()
  @IsString()
  specialization?: string;
}

export class CreateCategoryDto {
  @ApiProperty({ example: 'NEET Chemistry' })
  @IsString()
  name!: string;

  @ApiProperty({ example: 'neet-chemistry' })
  @IsString()
  @Matches(/^[a-z0-9-]+$/)
  slug!: string;
}

export class CreateCourseDto {
  @ApiProperty({ example: 'Physical Chemistry Crash Course' })
  @IsString()
  title!: string;

  @ApiProperty({ example: 'physical-chemistry-crash' })
  @IsString()
  @Matches(/^[a-z0-9-]+$/)
  slug!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  teacherId?: string;

  @ApiProperty({ example: 299900 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceInPaise!: number;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;
}

export class CreateSubjectDto {
  @ApiProperty()
  @IsUUID()
  courseId!: string;

  @ApiProperty({ example: 'Chemical Kinetics' })
  @IsString()
  title!: string;
}

export class CreateChapterDto {
  @ApiProperty()
  @IsUUID()
  subjectId!: string;

  @ApiProperty({ example: 'Rate Law & Order of Reaction' })
  @IsString()
  title!: string;
}

export class CreateVideoLectureDto {
  @ApiProperty()
  @IsUUID()
  chapterId!: string;

  @ApiProperty({ example: 'Lecture 1: First Order Kinetics' })
  @IsString()
  title!: string;

  @ApiProperty({ example: 'bunny-vid-123' })
  @IsString()
  bunnyVideoId!: string;

  @ApiProperty({ example: 'bunny-lib-01' })
  @IsString()
  bunnyLibraryId!: string;

  @ApiPropertyOptional({ example: 1800 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  durationSeconds?: number;

  @ApiPropertyOptional({ enum: LessonType })
  @IsOptional()
  @IsEnum(LessonType)
  type?: LessonType;
}

export class CreateLiveClassDto {
  @ApiProperty()
  @IsUUID()
  courseId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  teacherId?: string;

  @ApiProperty({ example: 'Live Doubt Clearing: GOC' })
  @IsString()
  title!: string;

  @ApiProperty({ enum: LiveProvider, default: LiveProvider.LIVEKIT })
  @IsEnum(LiveProvider)
  provider!: LiveProvider;

  @ApiProperty({ example: '2026-12-15T14:00:00.000Z' })
  @IsDateString()
  scheduledAt!: string;

  @ApiPropertyOptional({ default: 60 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(10)
  durationMinutes?: number;
}

export class CreateTestDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  courseId?: string;

  @ApiProperty({ example: 'NEET Mock Test 01' })
  @IsString()
  title!: string;

  @ApiProperty({ example: 60 })
  @Type(() => Number)
  @IsInt()
  @Min(5)
  durationMinutes!: number;

  @ApiProperty({ example: 180 })
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  totalMarks!: number;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  negativeMarking?: number;
}

export class QuestionOptionInputDto {
  @ApiProperty({ example: 'A' })
  @IsString()
  label!: string;

  @ApiProperty({ example: 'SN1 Mechanism' })
  @IsString()
  optionText!: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  isCorrect!: boolean;
}

export class CreateQuestionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  subjectId?: string;

  @ApiProperty({ enum: QuestionType, default: QuestionType.SINGLE_MCQ })
  @IsEnum(QuestionType)
  questionType!: QuestionType;

  @ApiProperty({ enum: DifficultyLevel, default: DifficultyLevel.MEDIUM })
  @IsEnum(DifficultyLevel)
  difficulty!: DifficultyLevel;

  @ApiProperty({ example: 'Which carbocation is most stable?' })
  @IsString()
  promptText!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  promptLatex?: string;

  @ApiPropertyOptional({ default: 4 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  marks?: number;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  negativeMarks?: number;

  @ApiProperty({ type: [QuestionOptionInputDto] })
  @IsArray()
  @ArrayMinSize(2)
  @ValidateNested({ each: true })
  @Type(() => QuestionOptionInputDto)
  options!: QuestionOptionInputDto[];
}

export class CreateStudyMaterialDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  courseId?: string;

  @ApiProperty({ example: 'Aldehydes & Ketones Summary PDF' })
  @IsString()
  title!: string;

  @ApiProperty({ enum: MaterialType })
  @IsEnum(MaterialType)
  materialType!: MaterialType;

  @ApiProperty({ example: 'tenants/naushad/notes/aldehydes.pdf' })
  @IsString()
  s3Key!: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  watermarkEnabled?: boolean;
}

export class CreateCouponDto {
  @ApiProperty({ example: 'CHEM25' })
  @IsString()
  @Matches(/^[A-Z0-9_-]+$/)
  code!: string;

  @ApiProperty({ enum: DiscountType })
  @IsEnum(DiscountType)
  discountType!: DiscountType;

  @ApiProperty({ example: 25 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  discountValue!: number;

  @ApiPropertyOptional({ example: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  maxUses?: number;
}

export class SendInstituteNotificationDto {
  @ApiProperty({ example: 'New Organic Chemistry DPP Uploaded' })
  @IsString()
  title!: string;

  @ApiProperty({ example: 'Check Chapter 2 for the latest practice sheet.' })
  @IsString()
  body!: string;
}

export class UpdateInstituteBrandingDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  appName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsHexColor()
  primaryColor?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsHexColor()
  secondaryColor?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  logoUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  splashScreenUrl?: string;
}

