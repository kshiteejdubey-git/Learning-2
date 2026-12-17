import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  DifficultyLevel,
  LiveClassStatus,
  LiveProvider,
  QuestionType,
} from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateTestSeriesDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  courseId?: string;

  @ApiProperty({ example: 'JEE Advanced Chemistry Full Mock 01' })
  @IsString()
  @MaxLength(150)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: 90 })
  @Type(() => Number)
  @IsInt()
  @Min(5)
  durationMinutes!: number;

  @ApiProperty({ example: 100 })
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  totalMarks!: number;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  negativeMarking?: number;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  randomizeQuestions?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  scheduledAt?: string;
}

export class QuestionOptionDto {
  @ApiProperty({ example: 'A' })
  @IsString()
  label!: string;

  @ApiProperty({ example: 'Tertiary carbocation' })
  @IsString()
  optionText!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  optionLatex?: string;

  @ApiProperty()
  @IsBoolean()
  isCorrect!: boolean;
}

export class CreateExamQuestionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  subjectId?: string;

  @ApiProperty({ enum: QuestionType })
  @IsEnum(QuestionType)
  questionType!: QuestionType;

  @ApiProperty({ enum: DifficultyLevel, default: DifficultyLevel.MEDIUM })
  @IsEnum(DifficultyLevel)
  difficulty!: DifficultyLevel;

  @ApiProperty()
  @IsString()
  promptText!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  promptLatex?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  explanationText?: string;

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

  @ApiProperty({ type: [QuestionOptionDto] })
  @IsArray()
  @ArrayMinSize(2)
  @ValidateNested({ each: true })
  @Type(() => QuestionOptionDto)
  options!: QuestionOptionDto[];
}

export class AttachQuestionsToTestDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  questionIds!: string[];
}

export class SubmitExamAttemptDto {
  @ApiProperty({
    description: 'Map of questionId -> array of selected optionIds (supports single & multi-correct)',
  })
  @IsObject()
  answers!: Record<string, string[]>;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  autoSubmitted?: boolean;
}

export class ScheduleLiveSessionDto {
  @ApiProperty()
  @IsUUID()
  courseId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  teacherId?: string;

  @ApiProperty({ example: 'Chemical Bonding Live Masterclass' })
  @IsString()
  title!: string;

  @ApiProperty({ enum: LiveProvider, default: LiveProvider.LIVEKIT })
  @IsEnum(LiveProvider)
  provider!: LiveProvider;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUrl()
  joinUrl?: string;

  @ApiProperty()
  @IsDateString()
  scheduledAt!: string;

  @ApiPropertyOptional({ default: 60 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(10)
  durationMinutes?: number;
}

export class AttachLiveRecordingDto {
  @ApiProperty({ example: 'bunny-rec-vid-001' })
  @IsString()
  recordingVideoId!: string;

  @ApiPropertyOptional({ enum: LiveClassStatus, default: LiveClassStatus.ENDED })
  @IsOptional()
  @IsEnum(LiveClassStatus)
  status?: LiveClassStatus;
}

