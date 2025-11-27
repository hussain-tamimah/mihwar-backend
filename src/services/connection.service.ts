import { Connection } from 'oracledb';
class ConnectionService {
  public pool = null;
  public connection = null;
  // public connection: Connection;

  public setConnection(connection: Connection) {
    this.connection = connection;
  }

  public getConnection() {
    return this.connection;
  }
}

const ConnectionServiceClass = new ConnectionService();
export default ConnectionServiceClass;
