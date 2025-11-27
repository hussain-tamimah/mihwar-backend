import { IsBoolean, IsEmail, IsNumber, IsString } from 'class-validator';

export class CreateUploadDto {
    @IsString()
    public userName: string;
}

export class GetAttachmentDto {
    public NOTIFICATION_ID: number;
    public FILE_DATA: Blob;
    public FILE_NAME: string;
    public FILE_CONTENT_TYPE: string;
}