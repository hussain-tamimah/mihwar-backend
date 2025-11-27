import { IsBoolean, IsEmail, IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateAbsenceEntryDto {
    @IsString()
    public startDate: string;

    @IsString()
    public endDate: string;

    @IsString()
    public absenceType: string;

    @IsString()
    public replacedByEmployee: string;

    @IsString()
    public reason: string;

    @IsString()
    public travelInfo: string;

    @IsString()
    public comments: string;

    @IsNumber()
    @IsOptional()
    public attachmentId: Number;

    @IsString()
    public deptartmentLocation: string;

    @IsString()
    public destinationLocation: string;

    @IsString()
    public deptartmentDate: string;

    @IsString()
    public returnDate: string;
}

export class GetAbsenceEntryDto {
    @IsString()
    public startDate: string;

    @IsString()
    public endDate: string;

    @IsString()
    public absenceType: string;
}