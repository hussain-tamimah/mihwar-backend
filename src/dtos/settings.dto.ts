import { IsArray, IsBoolean, IsEmail, IsNumber, IsString } from 'class-validator';

class notifList {
    @IsNumber()
    public notifList: number;
}

export class FYI_NOTIFICATION {
    @IsArray()
    public notifList: Array<notifList>;
}

export class FYA_NOTIFICATION {
    @IsArray()
    public notifList: Array<notifList>;

    @IsString()
    public response: string;

    @IsString()
    public comments: string;
}

export class DELEGATE_NOTIFICATION {
    @IsArray()
    public notifList: Array<notifList>;

    @IsString()
    public role: string;

    @IsString()
    public comments: string;
}