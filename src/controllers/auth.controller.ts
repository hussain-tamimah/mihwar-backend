import { Response } from 'express';
import { Controller, Body, Post, UseBefore, Res, Put } from 'routing-controllers';
import { CreateUserDto, ForgotPasswordDto, GetVerificationCode, ResetPassword, VerifyCode } from '@dtos/users.dto';
import { validationMiddleware } from '@middlewares/validation.middleware';
import oracledb from 'oracledb';
import { Helper } from '@/config/helper';
import ConnectionServiceClass from '@/services/connection.service';
import dbMiddleware from '@/middlewares/db.middleware';
@Controller()
@UseBefore(dbMiddleware)
export class AuthController {
  public connection = null;

  public connectionService = ConnectionServiceClass.getConnection();
  public helper = new Helper();

  @Post('/login')
  @UseBefore(validationMiddleware(CreateUserDto, 'body'))
  async logIn(@Res() res: Response, @Body() userData: CreateUserDto) {
    const { userName, password, mobileType, model, rememberMe, deviceToken } = userData;
    let connection = this.connectionService;
    var isVerified = true;
    var verifiedCode: string;

    try {
      var logQuery =
        'select MESSAGE_TEXT from XXDPC_MOB_MESSAGE_LOG where user_name = :P_USER_NAME and message_date = (select max(MESSAGE_DATE) from XXDPC_MOB_MESSAGE_LOG where user_name = :P_USER_NAME )';

      var userNameQueryVar = {
        P_USER_NAME: { dir: oracledb.BIND_IN, val: userName, type: oracledb.STRING },
      };
      var passwordQueryVar = {
        P_PASSWORD: { dir: oracledb.BIND_IN, val: password, type: oracledb.STRING },
      };
      var responseQueryVar = {
        response: { dir: oracledb.BIND_OUT, type: oracledb.STRING },
      };
      var responseModelVar = {
        P_MODEL: { dir: oracledb.BIND_IN, val: model, type: oracledb.STRING },
      };

      var verifyStatusQuery = `begin 
         :response := XXDPC_MOBILE_ABSENCE_PKG.Is_User_Verified (:P_USER_NAME, :P_PASSWORD, :P_MODEL); 
        end;`;

      let isVerifiedResponse = await connection.execute(verifyStatusQuery, {
        ...userNameQueryVar,
        ...passwordQueryVar,
        ...responseQueryVar,
        ...responseModelVar
      });
      isVerifiedResponse = this.helper.getSuccessResponse(isVerifiedResponse);

      // // setting auth code if user is not verified
      if (isVerifiedResponse?.response == 'F') {
        isVerified = false;
        var setAuthCodeQuery = `begin XXDPC_MOBILE_ABSENCE_PKG.Set_Otp_Auth(:P_USER_NAME,:P_OUT); end;`;

        let setAuthQueryResponse = await connection.execute(setAuthCodeQuery, {
          ...userNameQueryVar,
          P_OUT: { dir: oracledb.BIND_OUT, type: oracledb.STRING },
        });

        setAuthQueryResponse = this.helper.getSuccessResponse(setAuthQueryResponse);

        let setAuthQuerymessageResponse = await connection.execute(logQuery, userNameQueryVar);
        let { rows } = setAuthQuerymessageResponse;
        verifiedCode = rows[0][0];

        if (setAuthQueryResponse.P_OUT != 'S') {
          throw new Error(verifiedCode);
        }
      }

      // validate login with credentials
      var sqlQuery = `begin 
         :response := XXDPC_MOBILE_ABSENCE_PKG.EBS_AUTHENTICATE_MOBILE(:P_USER_NAME,:P_PASSWORD,:P_MOBILE_TYPE, :P_MODEL, :P_REMEMBER_ME_FLAG,:P_DEVICE_TOKEN); 
        end;`;
      var authQueryVars = {
        P_MOBILE_TYPE: { dir: oracledb.BIND_IN, val: mobileType, type: oracledb.STRING },
        P_REMEMBER_ME_FLAG: { dir: oracledb.BIND_IN, val: rememberMe, type: oracledb.STRING },
        P_DEVICE_TOKEN: { dir: oracledb.BIND_IN, val: deviceToken, type: oracledb.STRING },
      };

      let result = await connection.execute(sqlQuery, {
        ...authQueryVars,
        ...passwordQueryVar,
        ...userNameQueryVar,
        ...responseQueryVar,
        ...responseModelVar
      });
      result = this.helper.getSuccessResponse(result);

      // // get message logs or response token for user login api
      let messageResponse = await connection.execute(logQuery, userNameQueryVar);
      let { rows } = messageResponse;
      let response = rows[0][0];

      if (result?.response == 'F') {
        throw new Error(response);
      }

      return res.status(200).send({ response: response, isVerified, status: true, verifiedCode });
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }

  @Post('/forgotPassword')
  @UseBefore(validationMiddleware(ForgotPasswordDto, 'body'))
  async forgotPassword(@Res() res: Response, @Body() userData: ForgotPasswordDto) {
    try {
      const { userName } = userData;
      let connection = this.connectionService;

      var sqlQuery = 'begin' + ' :response := XXDPC_MOBILE_ABSENCE_PKG.REQUEST_CHANGE_PASSWORD(:P_USER_NAME); ' + 'end;';

      var bindvars = {
        response: { dir: oracledb.BIND_OUT, type: oracledb.STRING },
        P_USER_NAME: { dir: oracledb.BIND_IN, val: userName, type: oracledb.STRING },
      };

      let result = await connection.execute(sqlQuery, bindvars);
      result = this.helper.getSuccessResponse(result);

      if (result?.response != 'Success') throw new Error(result?.response);

      return res
        .status(200)
        .send({ message: 'Request for changing password has been initiated. Please check your email for verification code.', status: true });
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }

  @Post('/resetPassword')
  @UseBefore(validationMiddleware(ResetPassword, 'body'))
  async resetPassword(@Res() res: Response, @Body() userData: ResetPassword) {
    try {
      const { userName, password, code } = userData;
      let connection = this.connectionService;

      var sqlQuery = 'begin' + ' :response := XXDPC_MOBILE_ABSENCE_PKG.CHANGE_PASSWORD(:P_USER_NAME,:P_PASSWORD,:P_VERIFICATION_CODE); ' + 'end;';

      var bindvars = {
        response: { dir: oracledb.BIND_OUT, type: oracledb.STRING },
        P_USER_NAME: { dir: oracledb.BIND_IN, val: userName, type: oracledb.STRING },
        P_PASSWORD: { dir: oracledb.BIND_IN, val: password, type: oracledb.STRING },
        P_VERIFICATION_CODE: { dir: oracledb.BIND_IN, val: code, type: oracledb.STRING },
      };

      let result = await connection.execute(sqlQuery, bindvars);
      result = this.helper.getSuccessResponse(result);

      return res.status(200).send(result);
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }

  @Post('/verification-code')
  @UseBefore(validationMiddleware(GetVerificationCode, 'body'))
  async getVerificationCode(@Res() res: Response, @Body() userData: GetVerificationCode) {
    try {
      const { userName } = userData;
      let connection = this.connectionService;

      var sqlQuery = 'begin' + ' :response := XXDPC_MOBILE_ABSENCE_PKG.GET_VERIFICATION_CODE(:P_USER_NAME); ' + 'end;';

      var bindvars = {
        response: { dir: oracledb.BIND_OUT, type: oracledb.STRING },
        P_USER_NAME: { dir: oracledb.BIND_IN, val: userName, type: oracledb.STRING },
      };

      let result = await connection.execute(sqlQuery, bindvars);
      result = this.helper.getSuccessResponse(result);

      return res.status(200).send(result);
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }

  @Put('/verify-code')
  @UseBefore(validationMiddleware(VerifyCode, 'body'))
  async verifyCode(@Res() res: Response, @Body() body: VerifyCode) {
    try {
      const { userName, code, model } = body;
      let connection = this.connectionService;

      var sqlQuery = 'begin' + ' :response := XXDPC_MOBILE_ABSENCE_PKG.Verify_otp(:P_USER_NAME,:P_CODE,:P_MODEL); ' + 'end;';

      var bindvars = {
        response: { dir: oracledb.BIND_OUT, type: oracledb.STRING },
        P_USER_NAME: { dir: oracledb.BIND_IN, val: userName, type: oracledb.STRING },
        P_MODEL: { dir: oracledb.BIND_IN, val: model, type: oracledb.STRING },
        P_CODE: { dir: oracledb.BIND_IN, val: code, type: oracledb.STRING },
      };

      let result = await connection.execute(sqlQuery, bindvars);
      result = this.helper.getSuccessResponse(result);

      if (result.response == 'F') {
        throw new Error('Invalid Code');
      }

      return res.status(200).send({ status: true, message: 'Your account has been verified' });
    } catch (error) {
      return res.status(500).send({ message: error.message, status: false });
    }
  }
}
