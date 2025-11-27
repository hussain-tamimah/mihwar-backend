import { Helper } from '@/config/helper';
import { RequestWithUser } from '@/interfaces/auth.interface';
import ConnectionServiceClass from '@/services/connection.service';
import { Controller, Get, Req, Res } from 'routing-controllers';
import { Response } from 'express';
import OracleDB from 'oracledb';
import fs from 'fs';
import { BASE_URL } from '@/config';

@Controller()
export class IndexController {
  public connectionService = ConnectionServiceClass.getConnection();
  public helper = new Helper();

  // @Get('/')
  // index(@Res() res: Response) {
  //   const directory = 'assets/source/dapeco.apk';
  //   return `Download APK from : ${BASE_URL}/${directory}`;
  //   console.log(__dirname);
  //   // return res.sendFile();
  // }

  @Get('/set-push-notification')
  async setPushNotifications(@Res() res: Response, @Req() req: RequestWithUser) {
    try {
      let connection = this.connectionService;

      var sqlQuery =
        'SELECT ROWNUM line_number, NOTIFICATION_ID, FROM_USER, SUBJECT, SENT_DATE, USER_NAME, MESSAGE_RESPONSE, IS_VIEWABLE, MESSAGE_TYPE, MESSAGE_NAME, IS_READ, TOKEN_VALUE FROM apps.XXDPC_MOB_ABS_NOTIFICAIONS_V';

      let result = await connection.execute(sqlQuery);

      let response = this.helper.getFormattedResponseForListing(result);

      response = response.filter(item => {
        return item.TOKEN_VALUE != null;
      });

      var updateIds: Array<Number> = [];
      await Promise.all(
        response.map(async (nItem, index) => {
          const { MESSAGE_RESPONSE, IS_VIEWABLE, IS_READ, TOKEN_VALUE, SUBJECT, FROM_USER, NOTIFICATION_ID } = nItem;
          let data = { type: MESSAGE_RESPONSE, isViewable: IS_VIEWABLE, readStatus: IS_READ, id: NOTIFICATION_ID.toString() };

          if (IS_READ == 'N') {
            var response = await this.helper.sendPushNotifications(TOKEN_VALUE, FROM_USER, SUBJECT, data);
            if (response == true) {
              updateIds.push(NOTIFICATION_ID);
            }
          }
        }),
      );

      if (updateIds.length > 0) {
        let updateNotificationsQuery = `begin XXDPC_MOBILE_ABSENCE_PKG.push_notifications(:P_Notif_List,:P_Out); end;`;
        let updateResult = await connection.execute(updateNotificationsQuery, {
          P_Notif_list: { dir: OracleDB.BIND_IN, val: updateIds, type: OracleDB.NUMBER },
          P_Out: { dir: OracleDB.BIND_OUT, type: OracleDB.STRING },
        });
      }

      return res.status(200).send({ data: updateIds });
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }

  // async setPushNotifications() {
  //   let connection = this.connectionService;

  //   var sqlQuery = "SELECT ROWNUM line_number, NOTIFICATION_ID, FROM_USER, SUBJECT, SENT_DATE, USER_NAME, MESSAGE_RESPONSE, IS_VIEWABLE, MESSAGE_TYPE, MESSAGE_NAME, IS_READ, TOKEN_VALUE FROM apps.XXDPC_MOB_ABS_NOTIFICAIONS_V";

  //   let result = await connection.execute(sqlQuery);

  //   let response = this.helper.getFormattedResponseForListing(result);

  //   response = response.filter((item) => {
  //     return item.TOKEN_VALUE != null
  //   });

  //   var updateIds: Array<Number> = [];
  //   await Promise.all(
  //     response.map(async (nItem) => {
  //       const { MESSAGE_RESPONSE, IS_VIEWABLE, IS_READ, TOKEN_VALUE, SUBJECT, FROM_USER, NOTIFICATION_ID } = nItem;
  //       let data = { type: MESSAGE_RESPONSE, isViewable: IS_VIEWABLE, readStatus: IS_READ }

  //       if (IS_READ == 'N') {
  //         var response = await this.helper.sendPushNotifications(TOKEN_VALUE, FROM_USER, SUBJECT, data);
  //         if (response == true) {
  //           updateIds.push(NOTIFICATION_ID)
  //         }
  //       }
  //     })
  //   );

  //   if (updateIds.length > 0) {
  //     let updateNotificationsQuery = `begin XXDPC_MOBILE_ABSENCE_PKG.push_notifications(:P_Notif_List,:P_Out); end;`;
  //     let updateResult = await connection.execute(updateNotificationsQuery, {
  //       P_Notif_list: { dir: OracleDB.BIND_IN, val: updateIds, type: OracleDB.NUMBER },
  //       P_Out: { dir: OracleDB.BIND_OUT, type: OracleDB.STRING },
  //     });
  //   }

  //   // console.log(updateResult);
  // }
}
