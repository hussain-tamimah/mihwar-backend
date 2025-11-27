import { Response } from 'express';
import { Controller, Req, UseBefore, Res, Get, Param } from 'routing-controllers';
import { RequestWithUser } from '@interfaces/auth.interface';
import authMiddleware from '@middlewares/auth.middleware';
import oracledb from 'oracledb';
import { Helper } from '@/config/helper';
import _ from 'lodash';
import ConnectionServiceClass from '@/services/connection.service';
import dbMiddleware from '@/middlewares/db.middleware';
@Controller()
@UseBefore(authMiddleware)
@UseBefore(dbMiddleware)
export class EmployeeController {
  public connection = null;

  public connectionService = ConnectionServiceClass.getConnection();
  public helper = new Helper();

  @Get('/employeeDetail')
  async getEmployeeDetail(@Res() res: Response, @Req() req: RequestWithUser) {
    try {
      let connection = this.connectionService;
      let token = req.token;

      var sqlQuery =
        'select EMPLOYEE_NUMBER, EMPLOYEE_NAME, EMPLOYMENT_CATEGORY, GENDER, EMAIL_ADDRESS,\n' +
        ' DATE_OF_BIRTH, HIRE_DATE, NATIONALITY, DEPARTMENT, EMPLOYEE_LOCATION,\n' +
        ' JOB, POSITION, GRADE, SUPERVISOR, SUPERVISOR_NUMBER, MOBILE, IMAGE_PATH,IS_VERIFIED from apps.xxdpc_mob_employe_view where employee_number in (select user_name from xxdpc_mob_user where session_value =:p)';

      let result = await connection.execute(sqlQuery, { p: { type: oracledb.STRING, val: token } });

      const { rows = [], metaData = [] } = result;
      let columns = this.helper.getResponseFormattedHeaderColumns(metaData);
      var response = {};

      if (rows.length > 0) {
        let innerRows = rows[0];
        innerRows.forEach((element: any, index: string | number) => {
          response[columns[index]] = element;
        });
      }

      return res.status(200).send({ data: response });
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }

  @Get('/absenceEmployeeList')
  async getAbsenceEmployeeList(@Res() res: Response, @Req() req: RequestWithUser) {
    try {
      let connection = this.connectionService;
      let token = req.token;

      var sqlQuery =
        "select distinct employee_number as Id , employee_name || ' (' ||employee_number ||')' as Display_name from apps.XXDPC_MOB_ALL_EMPLOYE_V order by 2";

      let result = await connection.execute(sqlQuery, []);
      let response = this.helper.getFormattedResponseForListing(result);

      return res.status(200).send({ data: response });
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }

  @Get('/get-employee-department/:id')
  async getEmployeeListByDepartment(@Res() res: Response, @Req() req: RequestWithUser, @Param('id') id: number) {
    try {
      let connection = this.connectionService;

      var sqlQuery =
        "select distinct employee_number as Id , employee_name || ' (' ||employee_number ||')' as Display_name from apps.XXDPC_MOB_ALL_EMPLOYE_V where department_id =:p order by 2";

      let result = await connection.execute(sqlQuery, { p: { type: oracledb.NUMBER, val: id } });
      return res.status(200).send(result);
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }

  @Get('/get-periods')
  async getPeriods(@Res() res: Response) {
    try {
      let connection = this.connectionService;

      var sqlQuery = 'SELECT TIME_PERIOD_ID Id, PERIOD_NAME Display_name FROM apps.XXDPC_MOB_PAY_PERIODS';

      let result = await connection.execute(sqlQuery, {});
      let response = this.helper.getFormattedResponseForListing(result);

      return res.status(200).send({ data: response });
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }

  @Get('/pay-slip/:id/:user')
  async getPaySlipById(@Res() res: Response, @Req() req: RequestWithUser, @Param('id') id: number, @Param('user') user: string) {
    try {
      let connection = this.connectionService;

      var sqlQuery =
        ' select employee_number, time_period_id , period_name,element_name, RESULT_VALUE, Classification_name  from \n' +
        'apps.XXDPC_MOB_PAYSLIP\n' +
        `where employee_number = '${user}'` +
        `and TIME_PERIOD_ID = ${id}` +
        'union all\n' +
        "select employee_number, time_period_id , period_name, 'Net Salary' element_name, sum(case when classification_name like '%Deduction%'then -1* result_value else result_value end) as RESULT_VALUE, 'Total' Classification_name from \n" +
        'apps.XXDPC_MOB_PAYSLIP\n' +
        `where employee_number = '${user}'` +
        `and TIME_PERIOD_ID = ${id}` +
        'group by employee_number, time_period_id , period_name';

      let result = await connection.execute(sqlQuery, {});
      let response = this.helper.getFormattedResponseForListing(result);

      let data = [];

      let earnings = [];
      let deductions = [];
      let total = [];

      response.forEach((item, index) => {
        const { RESULT_VALUE, ELEMENT_NAME, CLASSIFICATION_NAME } = item;
        data.push({ value: RESULT_VALUE.toString(), label: ELEMENT_NAME, classification: CLASSIFICATION_NAME });
      });

      earnings = data.filter(item => {
        const { classification } = item;
        if (classification == 'Earnings') {
          return item;
        }
      });

      deductions = data.filter(item => {
        const { classification = '' } = item;
        if (classification.includes('Deductions')) {
          return item;
        }
      });

      total = data.filter(item => {
        const { classification } = item;
        if (classification == 'Total') {
          return item;
        }
      });

      return res.status(200).send({ deductions, earnings, total: total?.[0] });
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }
}
