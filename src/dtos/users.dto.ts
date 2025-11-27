import { IsOptional, IsString } from 'class-validator';

export class CreateUserDto {
  @IsString()
  public userName: string;

  @IsString()
  public password: string;

  @IsString()
  public mobileType: string;

  @IsString()
  public model: string;

  @IsString()
  public rememberMe: string;

  @IsOptional()
  @IsString()
  public deviceToken: string;
}

export class ForgotPasswordDto {
  @IsString()
  public userName: string;
}

export class ResetPassword {
  @IsString()
  public userName: string;

  @IsString()
  public password: string;

  @IsString()
  public code: string;
}

export class GetVerificationCode {
  @IsString()
  public userName: string;
}
export class VerifyCode {
  @IsString()
  public userName: string;

  @IsString()
  public code: string;

  @IsString()
  public model: string;
}
