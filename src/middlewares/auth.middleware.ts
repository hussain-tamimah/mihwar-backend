import { NextFunction, Response } from 'express';
import { HttpException } from '@exceptions/HttpException';
import { RequestWithUser } from '@interfaces/auth.interface';
import oracledb from 'oracledb';
import _ from 'lodash';
import ConnectionServiceClass from '@/services/connection.service';

const authMiddleware = async (req: RequestWithUser, res: Response, next: NextFunction) => {
  try {
    var connectionService = ConnectionServiceClass.getConnection();

    const Authorization = req.cookies['Authorization'] || (req.header('Authorization') ? req.header('Authorization').split('Bearer ')[1] : null);
    if (Authorization) {
      let connection = connectionService;
      var sqlQuery = 'select XXDPC_MOBILE_ABSENCE_PKG.VERIFY_SESSION_ACTIVE(:p) from dual';

      let result = await connection.execute(sqlQuery, {
        p: { type: oracledb.STRING, val: Authorization },
      });

      const { rows = null } = result;
      if (!rows || (_.isArray(rows) && rows[0][0] !== 'Success')) {
        throw new Error('Invalid');
      } else {
        req.token = Authorization;
        next();
      }
    } else {
      next(new HttpException(404, 'Authentication token missing'));
    }
  } catch (error) {
    next(new HttpException(401, 'Wrong authentication token'));
  }
};

export default authMiddleware;
