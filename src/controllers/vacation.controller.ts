import { Response } from 'express';
import { Controller, Req, UseBefore, Res, Get, Post, Body, Param, Delete } from 'routing-controllers';
import { RequestWithUser } from '@interfaces/auth.interface';
import authMiddleware from '@middlewares/auth.middleware';
import oracledb from 'oracledb';
import { Helper } from '@/config/helper';
import { validationMiddleware } from '@/middlewares/validation.middleware';
import { CreateVacationDto } from '@/dtos/vacation.dto';
import ConnectionServiceClass from '@/services/connection.service';
import dbMiddleware from '@/middlewares/db.middleware';
@Controller('/vacations')
@UseBefore(authMiddleware)
@UseBefore(dbMiddleware)
export class VacationsController {
  public connection = null;

  public connectionService = ConnectionServiceClass.getConnection();
  public helper = new Helper();

  @Post('/create')
  @UseBefore(validationMiddleware(CreateVacationDto, 'body'))
  async createVations(@Res() res: Response, @Body() vacationEntryData: CreateVacationDto, @Req() req: RequestWithUser) {
    try {
      const { itemType, messageName, beginDate, endDate, delegateEmployee, comments } = vacationEntryData;
      let connection = this.connectionService;
      let token = req.token;

      var sqlQuery = `BEGIN XXDPC_MOBILE_ABSENCE_PKG.CREATE_VACATION(:P_SESSION,:P_ITEM_TYPE,:P_MESSAGE_NAME,:P_BEGIN_DATE,:P_END_DATE,:P_DELEGATE_EMPLOYEE,:P_COMMENTS,:P_OUT_MSG); END;`;

      var bindvars = {
        P_SESSION: { dir: oracledb.BIND_IN, val: token, type: oracledb.STRING },
        P_ITEM_TYPE: { dir: oracledb.BIND_IN, val: itemType, type: oracledb.STRING },
        P_MESSAGE_NAME: { dir: oracledb.BIND_IN, val: messageName, type: oracledb.STRING },
        P_BEGIN_DATE: { dir: oracledb.BIND_IN, val: beginDate, type: oracledb.STRING },
        P_END_DATE: { dir: oracledb.BIND_IN, val: endDate, type: oracledb.STRING },
        P_DELEGATE_EMPLOYEE: { dir: oracledb.BIND_IN, val: delegateEmployee, type: oracledb.STRING },
        P_COMMENTS: { dir: oracledb.BIND_IN, val: comments, type: oracledb.STRING },

        P_OUT_MSG: { dir: oracledb.BIND_OUT, type: oracledb.STRING },
      };

      let result = await connection.execute(sqlQuery, bindvars, {
        outFormat: oracledb.OUT_FORMAT_OBJECT,
      });

      result = this.helper.getSuccessResponse(result);

      return res.status(200).json(result);
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }

  @Delete('/:id')
  async DeleteVacationRule(@Res() res: Response, @Req() req: RequestWithUser, @Param('id') id: number) {
    try {
      let connection = this.connectionService;

      var sqlQuery = 'begin  DELETE Apps.WF_ROUTING_RULES where RULE_ID = :p ; commit; end;';

      let result = await connection.execute(sqlQuery, { p: { type: oracledb.NUMBER, val: id } });
      return res.status(200).send({ data: result, message: 'Vacation rule has been deleted', status: true });
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }

  @Get('/')
  async getVacationList(@Res() res: Response, @Req() req: RequestWithUser) {
    try {
      let connection = this.connectionService;
      let token = req.token;

      var sqlQuery =
        'SELECT RULE_ID, RULE_NAME, EMPLOYEE_NUMBER, DELEGATE_TO_USER as Delegate_employee, TYPE_DISPLAY as Item_Type,\n' +
        ' MSG_DISPLAY as message_name, BEGIN_DATE, END_DATE, ACTION, \n' +
        ' IS_ACTIVE FROM apps.XXDPC_MOB_VACATION_RULE  where employee_number in (select user_name from xxdpc_mob_user where session_value =:p) ORDER BY BEGIN_DATE';

      let result = await connection.execute(sqlQuery, { p: { type: oracledb.STRING, val: token } });

      let response = this.helper.getFormattedResponseForListing(result);
      return res.status(200).send({ data: response });
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }

  @Get('/get-item-types/:employeeNumber')
  async getItemTypes(@Res() res: Response, @Req() req: RequestWithUser, @Param('employeeNumber') employeeNumber: string) {
    try {
      let connection = this.connectionService;

      var sqlQuery =
        'select rownum as Id ,NAME, display_name from (\n' +
        "SELECT '--' || apps.wf_core.TRANSLATE ('ALL') || '--' AS DISPLAY_NAME, '*' AS NAME\n" +
        '  FROM DUAL\n' +
        'UNION\n' +
        'SELECT DISTINCT ItemTypesEO.DISPLAY_NAME, ItemTypesEO.NAME\n' +
        '  FROM apps.WF_ITEM_TYPES_VL ItemTypesEO, apps.WF_NOTIFICATIONS NotificationsEO\n' +
        ' WHERE     ItemTypesEO.NAME = NotificationsEO.MESSAGE_TYPE\n' +
        '       AND NotificationsEO.RECIPIENT_ROLE IN (SELECT UserRolesEO.ROLE_NAME\n' +
        '                                                FROM apps.WF_USER_ROLES UserRolesEO\n' +
        '                                               WHERE     UserRolesEO.USER_NAME = :p \n' +
        "                                                     AND UserRolesEO.USER_ORIG_SYSTEM = 'PER'\n" +
        '                                                     AND UserRolesEO.USER_ORIG_SYSTEM_ID = (SELECT PERSON_ID FROM apps.PER_ALL_PEOPLE_F \n' +
        '                                                            WHERE SYSDATE BETWEEN EFFECTIVE_START_DATE AND EFFECTIVE_END_DATE AND EMPLOYEE_NUMBER = :p ))\n' +
        'UNION\n' +
        'SELECT DISTINCT ItemTypesEO.DISPLAY_NAME, ItemTypesEO.NAME\n' +
        '  FROM apps.WF_ITEM_TYPES_VL ItemTypesEO\n' +
        ' WHERE ItemTypesEO.NAME IN (SELECT lookup_code\n' +
        '                              FROM apps.fnd_lookups\n' +
        "                             WHERE     lookup_type = 'WF_RR_ITEM_TYPES'\n" +
        "                                   AND enabled_flag = 'Y'\n" +
        '                                   AND TRUNC (\n' +
        '                                          NVL (start_date_active, SYSDATE),\n' +
        "                                          'dd') <= TRUNC (SYSDATE, 'dd')\n" +
        '                                   AND TRUNC (NVL (end_date_active, SYSDATE),\n' +
        "                                              'dd') >= TRUNC (SYSDATE, 'dd'))\n" +
        'ORDER BY DISPLAY_NAME)';

      let result = await connection.execute(sqlQuery, { p: { type: oracledb.STRING, val: employeeNumber } });
      let response = this.helper.getFormattedResponseForListing(result);

      return res.status(200).send({ data: response });
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }

  @Get('/get-messages/:itemType/:employeeNumber')
  async getMessages(
    @Res() res: Response,
    @Req() req: RequestWithUser,
    @Param('employeeNumber') employeeNumber: string,
    @Param('itemType') itemType: string,
  ) {
    try {
      let connection = this.connectionService;

      var sqlQuery =
        'select rownum as Id , name, display_name from (\n' +
        "SELECT 'ALL' name,'--' || apps.wf_core.TRANSLATE ('ALL') || '--' AS DISPLAY_NAME\n" +
        '  FROM DUAL\n' +
        'UNION ALL\n' +
        'SELECT  MessagesEO.name, MessagesEO.DISPLAY_NAME\n' +
        '  FROM apps.WF_MESSAGES_VL MessagesEO, apps.WF_NOTIFICATIONS NtfEO\n' +
        ' WHERE     MessagesEO.TYPE = :ITEM_TYPE' +
        '       AND MessagesEO.TYPE = NtfEO.MESSAGE_TYPE\n' +
        '       AND MessagesEO.NAME = NtfEO.MESSAGE_NAME\n' +
        '       AND NtfEO.RECIPIENT_ROLE IN (SELECT UserRolesEO.ROLE_NAME\n' +
        '                                      FROM apps.WF_USER_ROLES UserRolesEO\n' +
        '                                     WHERE     UserRolesEO.USER_NAME = :EMPLOYEE_NUMBER\n' +
        '                                           AND UserRolesEO.USER_ORIG_SYSTEM =\n' +
        "                                                  'PER'\n" +
        '                                           AND UserRolesEO.USER_ORIG_SYSTEM =\n' +
        "                                                  'PER')\n" +
        'UNION\n' +
        'SELECT DISTINCT MessagesEO.name, MessagesEO.DISPLAY_NAME\n' +
        '  FROM apps.WF_MESSAGES_VL MessagesEO\n' +
        ' WHERE MessagesEO.TYPE = :ITEM_TYPE' +
        ')';

      let result = await connection.execute(sqlQuery, {
        EMPLOYEE_NUMBER: { type: oracledb.STRING, val: employeeNumber },
        ITEM_TYPE: { type: oracledb.STRING, val: itemType },
      });

      let response = this.helper.getFormattedResponseForListing(result);
      return res.status(200).send({ data: response });
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }
}
