import { Response } from 'express';
import { Controller, Req, UseBefore, Res, Get, Param } from 'routing-controllers';
import { RequestWithUser } from '@interfaces/auth.interface';
import authMiddleware from '@middlewares/auth.middleware';
import oracledb from 'oracledb';
import { Helper } from '@/config/helper';
import _ from 'lodash';
import ConnectionServiceClass from '@/services/connection.service';
import dbMiddleware from '@/middlewares/db.middleware';
import utils from '@/config/utils';
@Controller('/notifications')
@UseBefore(authMiddleware)
@UseBefore(dbMiddleware)
export class NotificationController {
  public connection = null;

  public connectionService = ConnectionServiceClass.getConnection();
  public helper = new Helper();

  @Get('/absence-count')
  async getAbsenceNotificationCount(@Res() res: Response, @Req() req: RequestWithUser) {
    try {
      let connection = this.connectionService;
      let token = req.token;

      var sqlQuery =
        'select count(*) counter from apps.xxdpc_mob_all_notification\n' +
        'where user_name in (select user_name from xxdpc_mob_user where session_value =:p )';

      let result = await connection.execute(sqlQuery, { p: { type: oracledb.STRING, val: token } });
      return res.status(200).json(result);
    } catch (error) {
      return res.status(500).json({ message: error.message, status: false });
    }
  }

  // Gets the list of pending notifications for an employee.
  @Get('/')
  async getAllNotifications(@Res() res: Response, @Req() req: RequestWithUser) {
    try {
      let connection = this.connectionService;
      let token = req.token;

      var sqlQuery =
        'SELECT ROWNUM line_number,\n' +
        '       notification_id,\n' +
        '       from_user,\n' +
        '       subject,\n' +
        '       sent_date,\n' +
        '       RECIPIENT_ROLE user_name,\n' +
        '       CASE\n' +
        '          WHEN ((SELECT COUNT (*)\n' +
        '                  FROM apps.WF_MESSAGE_ATTRIBUTES WMA\n' +
        '                 WHERE     WMA.MESSAGE_TYPE = WN.MESSAGE_TYPE\n' +
        '                       AND WMA.MESSAGE_NAME = WN.MESSAGE_NAME\n' +
        "                       AND WMA.SUBTYPE = 'RESPOND') > 0  ) and WN.MESSAGE_TYPE= 'HRSSA'  or  ((SELECT COUNT (*)\n" +
        '                  FROM apps.WF_MESSAGE_ATTRIBUTES WMA\n' +
        '                 WHERE     WMA.MESSAGE_TYPE = WN.MESSAGE_TYPE\n' +
        '                       AND WMA.MESSAGE_NAME = WN.MESSAGE_NAME\n' +
        "                       AND WMA.SUBTYPE = 'RESPOND') > 0  ) \n" +
        '          THEN\n' +
        "             'FYA'\n" +
        '          ELSE\n' +
        "             'FYI'\n" +
        '       END\n' +
        '          AS message_response,\n' +
        "       /*case when  nvl(r.status , 'N') = 'Y' and (SELECT COUNT (*)\n" +
        '                  FROM apps.WF_MESSAGE_ATTRIBUTES WMA\n' +
        '                 WHERE     WMA.MESSAGE_TYPE = WN.MESSAGE_TYPE\n' +
        '                       AND WMA.MESSAGE_NAME = WN.MESSAGE_NAME\n' +
        "                       AND WMA.SUBTYPE = 'RESPOND') > 0 then 'Y' else 'N' end */" +
        "case when WN.MESSAGE_TYPE= 'HRSSA' and MESSAGE_NAME LIKE 'HR_EMB%APPR%' and UPPER(subject) not like '%ERROR%' then 'Y' else 'N' end  \n" +
        '          IS_VIEWABLE, MESSAGE_TYPE,  MESSAGE_NAME\n' +
        '  FROM apps.WF_NOTIFICATIONS WN, apps.HR_API_TRANSACTIONS r\n' +
        ' WHERE 1 = 1 \n' +
        '        and wn.item_key = r.item_key(+) \n' +
        "       AND wn.status = 'OPEN' \n" +
        "       AND TRANSACTION_REF_TABLE = 'PER_ABSENCE_ATTENDANCES' \n" +
        "       AND MESSAGE_NAME <> 'HR_FIX_APPROVER_HIER_MSG' /*Excluding errored notifications*/\n" +
        '       and RECIPIENT_ROLE in (select user_name from xxdpc_mob_user where session_value = :p) order by sent_date desc';

      let result = await connection.execute(sqlQuery, { p: { type: oracledb.STRING, val: token } });

      let response = this.helper.getFormattedResponseForListing(result);

      let infoNotifications = [];
      let actionNotifications = [];

      infoNotifications = response.filter(item => {
        if (item.MESSAGE_RESPONSE == 'FYI') {
          const { SENT_DATE } = item;
          item.FORMATTED_DATE = utils.dateStringToReadable(SENT_DATE);
          return item;
        }
      });

      actionNotifications = response.filter(item => {
        if (item.MESSAGE_RESPONSE == 'FYA') {
          const { SENT_DATE } = item;
          item.FORMATTED_DATE = utils.dateStringToReadable(SENT_DATE);
          return item;
        }
      });

      return res.status(200).send({ data: { info: infoNotifications, action: actionNotifications } });
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }

  @Get('/:id')
  async getNotificationById(@Res() res: Response, @Req() req: RequestWithUser, @Param('id') id: number) {
    try {
      let connection = this.connectionService;

      var sqlQuery =
        'select NOTIFICATION_ID, EMPLOYEE_NUMBER, GLOBAL_NAME, ABSENCE_TYPE, LEAVE_START_DATE as Start_date,\n' +
        ' LEAVE_END_DATE as End_date, ABSENCE_DAYS, ITEM_KEY, CREATION_DATE, FILE_NAME,\n' +
        ` FILE_CONTENT_TYPE, Comments, replaced_By_Employee, current_balance , approver_notes, status from apps.XXDPC_MOB_ABSENCE_RECORD where NOTIFICATION_ID = ${id}`;

      let result = await connection.execute(sqlQuery, {});
      let response = this.helper.getFormattedResponseForListing(result);
      if (!response?.[0] || _.isEmpty(response?.[0])) {
        throw new Error('Invalid ID');
      }

      return res.status(200).send({ data: response?.[0] });
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }
}

// PROCEDURE push_notifications (P_Notif_List   IN     Numbersarray,
//     p_out             OUT CHAR)
