import { Response } from 'express';
import { Controller, Req, UseBefore, Res, Get, Post, Param, UploadedFile, Delete, Body } from 'routing-controllers';
import { RequestWithUser } from '@interfaces/auth.interface';
import authMiddleware from '@middlewares/auth.middleware';
import oracledb from 'oracledb';
import { Helper } from '@/config/helper';
import fs from 'fs';
import { CreateUploadDto } from '@/dtos/upload.dto';
const mime = require('mime-types');
import ConnectionServiceClass from '@/services/connection.service';
import { Blob } from 'buffer';
import utils from '@/config/utils';
import dbMiddleware from '@/middlewares/db.middleware';
import path from 'path';
@Controller('/upload')
@UseBefore(authMiddleware)
@UseBefore(dbMiddleware)
export class UploadController {
  public connection = null;

  public connectionService = ConnectionServiceClass.getConnection();
  public helper = new Helper();

  @Post('/single')
  // @UseBefore(validationMiddleware(CreateUploadDto, 'query'))
  async singleFileUpload(
    @Res() res: Response,
    @UploadedFile('file') file: Express.Multer.File,
    // @Body() uploadData: CreateUploadDto,
    @Req() req: RequestWithUser,
  ) {
    try {
      let attachmentId = 0;

      const { buffer, originalname, mimetype } = file;
      // const { userName } = uploadData;

      if (!Helper.fileTypes.includes(mimetype)) throw new Error("Requested file is not allowed.");

      let connection = this.connectionService;
      let token = req.token;

      var sqlQuery = `begin 
         :ATTACHMENT_ID := XXDPC_MOBILE_ABSENCE_PKG.STAGE_ATTACHMENT(:P_Session,:P_BLOB_DATA, :P_MIME_TYPE, :P_FILE_NAME); 
        end;`;

      var bindvars = {
        ATTACHMENT_ID: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER },
        P_Session: { dir: oracledb.BIND_IN, val: token, type: oracledb.STRING },
        P_BLOB_DATA: { dir: oracledb.BIND_IN, val: buffer, type: oracledb.BLOB },
        P_MIME_TYPE: { dir: oracledb.BIND_IN, val: mimetype, type: oracledb.STRING },
        P_FILE_NAME: { dir: oracledb.BIND_IN, val: originalname, type: oracledb.STRING },
      };

      let result = await connection.execute(sqlQuery, bindvars);
      result = this.helper.getSuccessResponse(result);

      return res.status(200).json(result);
    } catch (error) {
      return res.status(500).json({ message: error.message, status: false });
    }
  }

  @Delete('/:id')
  async deleteSingleAttachment(@Res() res: Response, @Req() req: RequestWithUser, @Param('id') id: number) {
    try {
      let connection = this.connectionService;

      var sqlQuery = `BEGIN XXDPC_MOBILE_ABSENCE_PKG.STAGE_DELETE_ATTACHMENT(:P_ATTACH_ID,:P_OUT); END;`;

      var bindvars = {
        P_ATTACH_ID: { dir: oracledb.BIND_IN, val: id, type: oracledb.NUMBER },
        P_OUT: { dir: oracledb.BIND_OUT, type: oracledb.STRING },
      };

      let result = await connection.execute(sqlQuery, bindvars, {
        outFormat: oracledb.OUT_FORMAT_OBJECT,
      });

      result = this.helper.getSuccessResponse(result);
      const { P_OUT } = result;

      if (P_OUT != 'Success') throw new Error(P_OUT);

      return res.status(200).json(result);
    } catch (error) {
      return res.status(500).json({ message: error.message, status: false });
    }
  }

  @Get('/:id')
  async getFileAttachmentById(@Res() res: Response, @Req() req: RequestWithUser, @Param('id') id: number) {
    try {
      let connection = this.connectionService;
      let blobResult: Blob;
      let rootDir = 'src';
      let directory = '/assets/profile/';

      oracledb.fetchAsBuffer = [oracledb.BLOB];
      var sqlQuery = `select NOTIFICATION_ID, FILE_DATA ,FILE_NAME, FILE_CONTENT_TYPE from apps.XXDPC_MOB_CTM_ATTACHMENT_v
            where notification_id = ${id}
            union all
            select NOTIFICATION_ID, FILE_DATA, FILE_NAME, FILE_CONTENT_TYPE from apps.XXDPC_MOB_STD_ATTACHMENT_v
            where notification_id = ${id}`;

      var bindvars = {
        // P_FILE: { dir: oracledb.BIND_OUT, type: oracledb.BLOB },
        // P_NOTIF_ID: { dir: oracledb.BIND_IN, val: id, type: oracledb.NUMBER },
      };

      let result = await connection.execute(sqlQuery, bindvars);
      const { metaData = [], rows = [] } = result;
      console.log(metaData);
      let columns = this.helper.getResponseFormattedHeaderColumns(metaData);
      var response: any = {};

      if (rows.length > 0) {
        let innerRows = rows[0];
        innerRows.forEach((element: any, index: string | number) => {
          response[columns[index]] = element;
        });
      }

      if (!response?.FILE_DATA) throw new Error('No attachmend found');

      blobResult = response?.FILE_DATA;

      let dirImage = directory + response?.FILE_NAME;
      let imagePath = rootDir + dirImage;

      fs.createWriteStream(imagePath).write(blobResult);

      return res.status(200).json({ status: true, data: dirImage });
    } catch (error) {
      return res.status(500).json({ message: error.message, status: false });
    }
  }

  @Post('/profile-picture')
  async uploadProfilePicture(
    @Res() res: Response,
    @UploadedFile('file') file: Express.Multer.File,
    @Body() uploadData: CreateUploadDto,
    @Req() req: RequestWithUser,
  ) {
    try {
      const { token } = req;

      const { userName } = uploadData;
      const { originalname, mimetype } = file;
      console.log(mimetype);

      if (!Helper.imageTypes.includes(mimetype)) throw new Error("Requested file is not allowed.");

      let fileName = utils.generateString(5);
      let imageName = `${fileName}-${userName as string}`;

      const directory = 'src/assets/profile/';

      // fs.readdir(directory, (err, files) => {
      //     files.forEach(file => {
      //         if (imageName == file.split('.')[0]) {
      //             console.log('huzaifa', imageName, file.split('.')[0]);
      //             fs.unlinkSync(directory + file);
      //             return;
      //         }
      //     });
      // });

      let name = `${imageName}${path.extname(originalname as string)}`;
      let filePath = `${directory}${name}`;
      let absPath = `assets/profile/${name}`;

      var sqlQuery = `begin XXDPC_MOBILE_ABSENCE_PKG.update_image_path(:P_Session,:P_IMAGE_PATH,:P_IMAGE_OUT); end;`;

      var bindvars = {
        P_Session: { dir: oracledb.BIND_IN, val: token, type: oracledb.STRING },
        P_IMAGE_PATH: { dir: oracledb.BIND_IN, val: absPath, type: oracledb.STRING },
        P_IMAGE_OUT: { dir: oracledb.BIND_OUT, type: oracledb.STRING },
      };

      let result = await this.connectionService.execute(sqlQuery, bindvars);
      result = this.helper.getSuccessResponse(result);

      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }

      fs.writeFile(filePath, file.buffer, err => {
        if (err) {
          return res.status(500).json({ message: err, status: false });
        }
      });

      return res.status(200).json({
        message: 'Profile has been updated',
        status: true,
        basePath: absPath,
        imagePath: result?.P_IMAGE_OUT,
      });
    } catch (error) {
      return res.status(500).json({ message: error.message, status: false });
    }
  }
}
