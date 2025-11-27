import { IsBoolean, IsEmail, IsNumber, IsString } from 'class-validator';

export class CreateVacationDto {
    @IsString()
    public itemType: string;

    @IsString()
    public messageName: string;

    @IsString()
    public beginDate: string;

    @IsString()
    public endDate: string;

    @IsString()
    public delegateEmployee: string;

    @IsString()
    public comments: string;
}