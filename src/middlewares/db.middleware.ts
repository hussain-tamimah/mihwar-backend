import { NextFunction, Response } from 'express';
import { HttpException } from '@exceptions/HttpException';
import { RequestWithUser } from '@interfaces/auth.interface';
import _ from 'lodash';
import ConnectionServiceClass from '@/services/connection.service';
import utils from '@/config/utils';

const dbMiddleware = async (req: RequestWithUser, res: Response, next: NextFunction) => {
  try {
    var connectionService = ConnectionServiceClass.getConnection();

    if (!connectionService) {
      let connection = await utils.initializeDatabaseConnection();
      if (!connection) {
        throw new Error('Database connectivity issue, please try again.');
      }
    }

    next();
  } catch (error) {
    next(new HttpException(401, error.toString()));
  }
};

export default dbMiddleware;
