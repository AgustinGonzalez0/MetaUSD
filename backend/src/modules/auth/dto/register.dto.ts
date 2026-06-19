import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'ana@metausd.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Ana' })
  @IsString()
  @MinLength(2)
  firstName: string;

  @ApiProperty({ example: 'Garcia' })
  @IsString()
  @MinLength(2)
  lastName: string;

  @ApiProperty({ example: 'MetaUSD#2026' })
  @IsString()
  @MinLength(8)
  password: string;
}
