import ConnectionServiceClass from '@/services/connection.service';
import * as admin from 'firebase-admin';
import { DataMessagePayload } from 'firebase-admin/lib/messaging/messaging-api';
export class Helper {
    static imageTypes = [
        'image/png',
        'image/jpeg',
        'image/jpg',
        'image/webp',
        'image/svg+xml',
    ];

    static fileTypes = [
        'application/pdf',
        'application/msword',
        ...Helper.imageTypes
    ];

    public connectionService = ConnectionServiceClass.getConnection();

    public getSuccessResponse(response: { outBinds?: any; }) {
        const { outBinds = null } = response;
        return outBinds;
    }

    public getResponseFormattedHeaderColumns(columns: any[]) {
        let __columns = [];

        columns.forEach((item: any) => {
            const { name } = item;
            __columns.push(name);
        });

        return __columns;
    }

    public getFormattedResponseForListing(result: any) {
        const { rows = [], metaData = [] } = result;
        let columns = this.getResponseFormattedHeaderColumns(metaData);
        var response = [];

        if (rows.length > 0) {
            let innerRows = rows;
            innerRows.forEach((element: any[], index: any) => {
                let obj = {};
                element.forEach((innerItem, index) => {
                    obj[columns[index]] = innerItem;
                });

                response.push(obj);
            });
        }

        return response;
    }

    public async sendPushNotifications(token: string, title: string, message: string, data: DataMessagePayload) {
        var payload = {
            notification: {
                title: title,
                body: message
            },
            data: data,
        };

        var options = {
            priority: "high",
            timeToLive: 60 * 60 * 24
        };

        let registrationToken = token;
        let response = await admin.messaging().sendToDevice(registrationToken, payload, options);

        const { successCount, results } = response;
        if (!successCount) {
            return results?.[0]?.error?.message;
        }

        return true;
    }

    public static formatErrorMessage(message: string) {
        return message ? message.split('*')[0] : message
    }
}