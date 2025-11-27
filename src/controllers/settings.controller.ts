import { Response } from 'express';
import { Controller, Req, UseBefore, Res, Post, Body, Get, Param } from 'routing-controllers';
import { RequestWithUser } from '@interfaces/auth.interface';
import authMiddleware from '@middlewares/auth.middleware';
import oracledb from 'oracledb';
import { Helper } from '@/config/helper';
import { DELEGATE_NOTIFICATION, FYA_NOTIFICATION, FYI_NOTIFICATION } from '@/dtos/settings.dto';
import utils from '@/config/utils';
import ConnectionServiceClass from '@/services/connection.service';
import * as admin from 'firebase-admin';
import dbMiddleware from '@/middlewares/db.middleware';
@Controller('/settings')
@UseBefore(authMiddleware)
@UseBefore(dbMiddleware)
export class SettingsController {
  public connection = null;

  public connectionService = ConnectionServiceClass.getConnection();
  public helper = new Helper();
  public admin = utils.getFirebaseInstance();

  @Post('/close-fyi-notification')
  async closeFyiNotification(@Res() res: Response, @Req() req: RequestWithUser, @Body() data: FYI_NOTIFICATION) {
    try {
      let connection = this.connectionService;
      let token = req.token;

      let { notifList } = data;

      var sqlQuery = `begin 
         :response := XXDPC_MOBILE_ABSENCE_PKG.Close_FYI_Notification(:P_Notif_list,:P_Session); 
        end;`;

      var bindvars = {
        response: { dir: oracledb.BIND_OUT, type: oracledb.STRING },
        P_Notif_list: { dir: oracledb.BIND_IN, val: notifList, type: oracledb.NUMBER },
        P_Session: { dir: oracledb.BIND_IN, val: token, type: oracledb.STRING },
      };

      let result = await connection.execute(sqlQuery, bindvars);
      result = this.helper.getSuccessResponse(result);

      if (result?.response != 'Success') throw new Error(result?.response);

      return res.status(200).send({ message: 'Requested notification has been closed', status: true });
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }

  @Post('/close-fya-notification')
  async closeFyaNotification(@Res() res: Response, @Req() req: RequestWithUser, @Body() data: FYA_NOTIFICATION) {
    try {
      let connection = this.connectionService;
      let token = req.token;

      let { notifList, response, comments } = data;
      var sqlQuery = `begin 
         :response := XXDPC_MOBILE_ABSENCE_PKG.Close_FYA_Notification(:P_Notif_list,:P_Response,:P_Comments,:P_Session); 
        end;`;

      var bindvars = {
        response: { dir: oracledb.BIND_OUT, type: oracledb.STRING },
        P_Notif_list: { dir: oracledb.BIND_IN, val: notifList, type: oracledb.NUMBER },
        P_Response: { dir: oracledb.BIND_IN, val: response, type: oracledb.STRING },
        P_Comments: { dir: oracledb.BIND_IN, val: comments, type: oracledb.STRING },
        P_Session: { dir: oracledb.BIND_IN, val: token, type: oracledb.STRING },
      };

      let result = await connection.execute(sqlQuery, bindvars);
      result = this.helper.getSuccessResponse(result);

      if (result?.response != 'Success') throw new Error(result?.response);

      return res.status(200).send({ message: 'Requested notification has been closed', status: true });
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }

  @Post('/delegate-notification')
  async delegateNotification(@Res() res: Response, @Req() req: RequestWithUser, @Body() data: DELEGATE_NOTIFICATION) {
    try {
      let connection = this.connectionService;
      let token = req.token;

      let { notifList, role, comments } = data;

      var sqlQuery = `begin XXDPC_MOBILE_ABSENCE_PKG.Wf_Delegate(:P_Notif_list,:P_Role,:P_Comments,:P_Session,:P_Out); end;`;

      var bindvars = {
        P_Notif_list: { dir: oracledb.BIND_IN, val: notifList, type: oracledb.NUMBER },
        P_Role: { dir: oracledb.BIND_IN, val: role, type: oracledb.STRING },
        P_Comments: { dir: oracledb.BIND_IN, val: comments, type: oracledb.STRING },
        P_Session: { dir: oracledb.BIND_IN, val: token, type: oracledb.STRING },
        P_Out: { dir: oracledb.BIND_OUT, type: oracledb.STRING },
      };

      let result = await connection.execute(sqlQuery, bindvars);
      result = this.helper.getSuccessResponse(result);

      if (result?.P_Out != 'Success') throw new Error(result?.P_Out);

      return res.status(200).send({ message: 'Requested notification has been closed', status: true });
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }

  @Get('/push-notification/:token')
  async pushNotification(@Res() res: Response, @Param('token') token: string) {
    try {
      if (!this.admin) {
        throw new Error('Firebase not connected');
      }

      var payload = {
        notification: {
          title: 'This is a Notification',
          body: 'This is the body of the notification message.',
        },
      };

      var options = {
        priority: 'high',
        timeToLive: 60 * 60 * 24,
      };

      let registrationToken = token;
      let response = await admin.messaging().sendToDevice(registrationToken, payload, options);
      const { successCount, results } = response;
      if (!successCount) {
        throw new Error(results?.[0]?.error?.message);
      }

      return res.status(200).json({ status: true, message: 'Notification has been sent' });
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }
}
