import { NextFunction, Response } from 'express';
import { HttpException } from '@exceptions/HttpException';
import { RequestWithUser } from '@interfaces/auth.interface';
import oracledb from 'oracledb';
import _ from 'lodash';
import ConnectionServiceClass from '@/services/connection.service';
import { Helper } from '@/config/helper';

const notificationMiddleware = async (req: RequestWithUser, res: Response, next: NextFunction) => {
    try {
        var helper = new Helper();
        var connectionService = ConnectionServiceClass.getConnection();
        const { token } = req;

        var sqlQuery = `begin 
        :P_Token := XXDPC_MOBILE_ABSENCE_PKG.Verify_Token_value(:P_Session); 
       end;`;

        var bindvars = {
            P_Session: { dir: oracledb.BIND_IN, val: token, type: oracledb.STRING },
            P_Token: { dir: oracledb.BIND_OUT, type: oracledb.STRING },
        };

        let result = await connectionService.execute(sqlQuery, bindvars);
        result = helper.getSuccessResponse(result);

        console.log(result);
        next();

    } catch (error) {
        console.log(error);
        next(new HttpException(401, 'Wrong authentication token'));
    }
};

export default notificationMiddleware;
