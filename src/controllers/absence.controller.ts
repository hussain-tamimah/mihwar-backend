import { Response } from 'express';
import { Controller, Req, UseBefore, Res, Get, Post, Body, Param } from 'routing-controllers';
import { RequestWithUser } from '@interfaces/auth.interface';
import authMiddleware from '@middlewares/auth.middleware';
import oracledb from 'oracledb';
import { Helper } from '@/config/helper';
import { validationMiddleware } from '@/middlewares/validation.middleware';
import { CreateAbsenceEntryDto, GetAbsenceEntryDto } from '@/dtos/absence.dto';
import ConnectionServiceClass from '@/services/connection.service';
import dbMiddleware from '@/middlewares/db.middleware';
@Controller('/absence')
@UseBefore(authMiddleware)
@UseBefore(dbMiddleware)
export class AbsenceController {
  public connection = null;

  public connectionService = ConnectionServiceClass.getConnection();
  public helper = new Helper();

  @Get('/types')
  async getAbsenceTypes(@Res() res: Response) {
    try {
      let connection = this.connectionService;

      var sqlQuery =
        'SELECT ABSENCE_ATTENDANCE_TYPE_ID AS ID, NAME as DISPLAY_NAME FROM apps.per_absence_attendance_types where sysdate BETWEEN NVL (date_effective, sysdate)\n' +
        '                                    AND  NVL (date_end, sysdate+1) order by NAME';

      let result = await connection.execute(sqlQuery, {});

      let response = this.helper.getFormattedResponseForListing(result);

      return res.status(200).send({ data: response });
    } catch (error) {
      return res.status(500).send({ message: Helper.formatErrorMessage(error.message), status: false });
    }
  }

  @Get('/travel')
  async getAbsenceTravelInfo(@Res() res: Response) {
    try {
      let connection = this.connectionService;

      var sqlQuery = 'select Id , display_name from  apps.XXDPC_MOB_TRAVEL_INFO';

      let result = await connection.execute(sqlQuery, {});
      let response = this.helper.getFormattedResponseForListing(result);

      return res.status(200).send({ data: response });
    } catch (error) {
      return res.status(500).send({ message: Helper.formatErrorMessage(error.message), status: false });
    }
  }

  @Get('/reasons/:id/')
  async getAbsenceReasons(@Res() res: Response, @Param('id') id: number) {
    try {
      let connection = this.connectionService;

      var sqlQuery = 'SELECT ID , DISPLAY_NAME FROM apps.XXDPC_ABSENCE_ATT_REASON WHERE TYPE_ID =:p';

      let result = await connection.execute(sqlQuery, { p: { type: oracledb.NUMBER, val: id } });
      let response = this.helper.getFormattedResponseForListing(result);

      return res.status(200).send({ data: response });
    } catch (error) {
      return res.status(500).send({ message: Helper.formatErrorMessage(error.message), status: false });
    }
  }

  @Post('/create')
  @UseBefore(validationMiddleware(CreateAbsenceEntryDto, 'body'))
  async createAbsence(@Res() res: Response, @Body() absenceEntryData: CreateAbsenceEntryDto, @Req() req: RequestWithUser) {
    try {
      const {
        startDate,
        endDate,
        absenceType,
        replacedByEmployee,
        reason,
        travelInfo,
        comments,
        attachmentId,
        deptartmentLocation,
        destinationLocation,
        deptartmentDate,
        returnDate,
      } = absenceEntryData;
      let connection = this.connectionService;
      let token = req.token;

      var sqlQuery = `BEGIN XXDPC_MOBILE_ABSENCE_PKG.Create_Sshr_Absence(:P_SESSION,:P_ABSENCE_TYPE,:P_INFO_DATE_START,:P_INFO_DATE_END,:P_USER_COMMENTS,:P_REPLACE,:P_TRAVEL_INFO,:P_REASON,:P_ATTACH_ID,:P_DEPT_LOCATION,:P_DEST_LOCATION,:P_DEPT_DATE,:P_RETURN_DATE,:P_OUT_MSG); END;`;

      var bindvars = {
        P_SESSION: { dir: oracledb.BIND_IN, val: token, type: oracledb.STRING },
        P_INFO_DATE_START: { dir: oracledb.BIND_IN, val: startDate, type: oracledb.STRING },
        P_INFO_DATE_END: { dir: oracledb.BIND_IN, val: endDate, type: oracledb.STRING },
        P_ABSENCE_TYPE: { dir: oracledb.BIND_IN, val: absenceType, type: oracledb.STRING },
        P_TRAVEL_INFO: { dir: oracledb.BIND_IN, val: travelInfo, type: oracledb.STRING },
        P_REPLACE: { dir: oracledb.BIND_IN, val: replacedByEmployee, type: oracledb.STRING },
        P_REASON: { dir: oracledb.BIND_IN, val: reason, type: oracledb.STRING },
        P_USER_COMMENTS: { dir: oracledb.BIND_IN, val: comments, type: oracledb.STRING },
        P_ATTACH_ID: { dir: oracledb.BIND_IN, val: attachmentId, type: oracledb.NUMBER },
        P_DEPT_LOCATION: { dir: oracledb.BIND_IN, val: deptartmentLocation, type: oracledb.STRING },
        P_DEST_LOCATION: { dir: oracledb.BIND_IN, val: destinationLocation, type: oracledb.STRING },
        P_DEPT_DATE: { dir: oracledb.BIND_IN, val: deptartmentDate, type: oracledb.STRING },
        P_RETURN_DATE: { dir: oracledb.BIND_IN, val: returnDate, type: oracledb.STRING },

        P_OUT_MSG: { dir: oracledb.BIND_OUT, type: oracledb.STRING },
      };

      let result = await connection.execute(sqlQuery, bindvars, {
        outFormat: oracledb.OUT_FORMAT_OBJECT,
      });

      result = this.helper.getSuccessResponse(result);

      return res.status(200).json(result);
    } catch (error) {
      return res.status(500).send({ message: Helper.formatErrorMessage(error.message), status: false });
    }
  }

  @Get('/')
  async getAbsenceList(@Res() res: Response, @Req() req: RequestWithUser) {
    try {
      let connection = this.connectionService;
      let token = req.token;

      var sqlQuery =
        'select absence_attendance_id, employee_number, FULL_NAME, absence_type, absence_category,approval_status,  start_date,  end_date, absence_days, update_y,  delete_y FROM\n' +
        'apps.xxdpc_mob_absence_history\n' +
        'where employee_number in (select user_name from xxdpc_mob_user where session_value =:p)';

      let result = await connection.execute(sqlQuery, { p: { type: oracledb.STRING, val: token } });
      let response = this.helper.getFormattedResponseForListing(result);

      return res.status(200).send({ data: response });
    } catch (error) {
      return res.status(500).send({ message: Helper.formatErrorMessage(error.message), status: false });
    }
  }

  @Get('/get-leave-balance')
  async getLeaveBalance(@Res() res: Response, @Req() req: RequestWithUser) {
    try {
      let connection = this.connectionService;
      let token = req.token;

      var sqlQuery = `begin 
         :response := XXDPC_MOBILE_ABSENCE_PKG.GET_LEAVE_BALANCE(:P_Session); 
        end;`;
      var bindvars = {
        response: { dir: oracledb.BIND_OUT, type: oracledb.STRING },
        P_Session: { dir: oracledb.BIND_IN, val: token, type: oracledb.STRING },
      };

      let result = await connection.execute(sqlQuery, bindvars);
      result = this.helper.getSuccessResponse(result);

      return res.status(200).json(result);
    } catch (error) {
      return res.status(500).send({ message: Helper.formatErrorMessage(error.message), status: false });
    }
  }

  @Post('/get-absencedays')
  @UseBefore(validationMiddleware(GetAbsenceEntryDto, 'body'))
  async getAbsenceDays(@Res() res: Response, @Body() absenceEntryData: GetAbsenceEntryDto, @Req() req: RequestWithUser) {
    try {
      const { startDate, endDate, absenceType } = absenceEntryData;
      let connection = this.connectionService;
      let token = req.token;

      var sqlQuery = `begin 
         :response := XXDPC_MOBILE_ABSENCE_PKG.GET_ABSENCE_DAYS(:p_session,:p_absence_type,:p_start_date,:p_end_date); 
        end;`;

      var bindvars = {
        p_session: { dir: oracledb.BIND_IN, val: token, type: oracledb.STRING },
        p_start_date: { dir: oracledb.BIND_IN, val: startDate, type: oracledb.STRING },
        p_end_date: { dir: oracledb.BIND_IN, val: endDate, type: oracledb.STRING },
        p_absence_type: { dir: oracledb.BIND_IN, val: absenceType, type: oracledb.STRING },

        response: { dir: oracledb.BIND_OUT, type: oracledb.STRING },
      };

      let result = await connection.execute(sqlQuery, bindvars);
      result = this.helper.getSuccessResponse(result);

      return res.status(200).json(result);
    } catch (error) {
      return res.status(500).send({ message: Helper.formatErrorMessage(error.message), status: false });
    }
  }
}
