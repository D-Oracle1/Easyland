import {
  IsBoolean, IsEmail, IsIn, IsInt, IsNotEmpty, IsObject, IsOptional, IsString, IsUrl,
  Matches, Max, MaxLength, Min, MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { DP_CATEGORIES } from '../dp.constants';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const lower = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);

export class DpSignupDto {
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(80) name: string;
  @Transform(lower) @IsEmail({}, { message: 'Enter a valid email address' }) @MaxLength(160) email: string;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsString() @MinLength(8, { message: 'Password must be at least 8 characters' }) @MaxLength(100) password: string;
}

export class DpLoginDto {
  @Transform(lower) @IsEmail({}, { message: 'Enter a valid email address' }) email: string;
  @IsString() @IsNotEmpty() @MaxLength(100) password: string;
}

export class DpForgotPasswordDto {
  @Transform(lower) @IsEmail({}, { message: 'Enter a valid email address' }) email: string;
}

export class DpResetPasswordDto {
  @IsString() @Matches(/^[a-f0-9]{64}$/, { message: 'This reset link is invalid' }) token: string;
  @IsString() @MinLength(8, { message: 'Password must be at least 8 characters' }) @MaxLength(100) password: string;
}

export class DpBannerDto {
  @Transform(trim) @IsString() @IsNotEmpty() @MaxLength(100) title: string;
  @Transform(trim) @IsOptional() @IsString() @MaxLength(500) description?: string;
  @IsOptional() @IsIn(DP_CATEGORIES as unknown as string[]) category?: string;
  @Transform(lower) @IsOptional() @IsString()
  @Matches(/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/, { message: 'Link can use 3–40 lowercase letters, numbers and dashes' })
  slug?: string;
  @IsUrl({ protocols: ['https'], require_protocol: true }) @MaxLength(500) imageUrl: string;
  @IsInt() @Min(200) @Max(8000) width: number;
  @IsInt() @Min(200) @Max(8000) height: number;
  @IsObject() layout: Record<string, any>;
  @IsOptional() @IsBoolean() isPublished?: boolean;
}

export class DpParticipantDto {
  @Transform(trim) @IsString() @IsNotEmpty({ message: 'Enter your name' }) @MaxLength(60) name: string;
  @Transform(trim) @IsString()
  @Matches(/^\+?[0-9 ()-]{7,20}$/, { message: 'Enter a valid phone number' })
  phone: string;
  @Transform(lower) @IsEmail({}, { message: 'Enter a valid email address' }) @MaxLength(160) email: string;
  @IsOptional() @IsBoolean() marketingConsent?: boolean;
}

export class DpUploadTokenDto {
  @IsString() @MaxLength(200) filename: string;
  @IsString() @MaxLength(60) contentType: string;
  @IsInt() @Min(1) size: number;
}
