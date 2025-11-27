import { ORACE_URL_STRING, ORA_PASSWORD, ORA_USER, CRON_TIME } from '@/config';
import ConnectionServiceClass from '@/services/connection.service';
import OracleDB, { Connection } from 'oracledb';
class Utils {
  public firebaseAdminInstance = null;

  public setFirebaseInstance(instance: any) {
    this.firebaseAdminInstance = instance;
  }

  public getFirebaseInstance() {
    return this.firebaseAdminInstance;
  }

  // public blobToFile = (blobOject, fileName: string): File => {
  //     var blob: any = blobOject;

  //     blob.lastModifiedDate = new Date();
  //     blob.name = fileName;

  //     return <File>blobOject;
  // }

  public generateString = (length: Number = 5): String => {
    var result = '';
    var characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    var charactersLength = characters.length;
    for (var i = 0; i < length; i++) {
      result += characters.charAt(Math.floor(Math.random() * charactersLength));
    }

    return result;
  };

  public async initializeDatabaseConnection(): Promise<Connection> {
    // OracleDB.initOracleClient({ libDir: ORACLE_CLIENT_PATH });

    let pool = await OracleDB.createPool({
      user: ORA_USER,
      password: ORA_PASSWORD,
      connectString: ORACE_URL_STRING,
    });

    let connection = await pool.getConnection();
    ConnectionServiceClass.setConnection(connection);

    return connection;
  }

  public dateStringToReadable(date: any) {
    if (date instanceof Date) {
      return new Date(date).toDateString();
    }

    return date;
  }
}

const utils = new Utils();
export default utils;
