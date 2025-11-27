import 'reflect-metadata';
import { defaultMetadataStorage } from 'class-transformer';
import { validationMetadatasToSchemas } from 'class-validator-jsonschema';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import hpp from 'hpp';
import morgan from 'morgan';
import { useExpressServer, getMetadataArgsStorage } from 'routing-controllers';
import { routingControllersToSpec } from 'routing-controllers-openapi';
import swaggerUi from 'swagger-ui-express';
import { NODE_ENV, PORT, LOG_FORMAT, ORIGIN, CREDENTIALS } from '@config';
import errorMiddleware from '@middlewares/error.middleware';
import { logger, stream } from '@utils/logger';
import utils from './config/utils';
import { CRON_TIME } from '@/config';
import * as admin from 'firebase-admin';
import bodyParser from 'body-parser';
// rate limiter for DDoS attack
import rateLimit from 'express-rate-limit'
import xss from "xss-clean";

// import session from 'express-session';
// import csurf from 'csurf';

class App {
  public app: express.Application;
  public env: string;
  public port: string | number;
  public cronTime: any;

  constructor(Controllers: Function[]) {
    // file deepcode ignore UseCsurfForExpress: <this app is being used for mobile application without session>
    // deepcode ignore UseCsurfForExpress: <this app is being used for mobile application without session>
    this.app = express();
    this.env = NODE_ENV || 'development';
    this.port = PORT || 3000;
    this.cronTime = CRON_TIME || 10000;

    this.initializeMiddlewares();
    this.initializeRoutes(Controllers);
    this.initializeSwagger(Controllers);
    this.initializeErrorHandling();
    this.initializeFirebaseAdmin();
    // this.initializeCron();

    // this.app.use(session({
    //   resave: true,
    //   saveUninitialized: true,
    //   secret: "notagoodsecret",
    //   cookie: { httpOnly: true }
    // }));

    // this.app.use(csurf());
    //     this.app.use(function (req, res, next) {
    //     res.locals.csrftoken = req.session._csrf;
    //     next();
    // });
  }

  public listen() {
    this.app.listen(this.port, async () => {
      await utils.initializeDatabaseConnection();
      console.log('oracle database connected');

      logger.info(`=================================`);
      logger.info(`======= ENV: ${this.env} =======`);
      logger.info(`🚀 App listening on the port ${this.port}`);
      logger.info(`=================================`);
    });
  }

  public getServer() {
    return this.app;
  }

  private initializeMiddlewares() {
    this.app.use(rateLimit({
      windowMs: 1 * 60 * 1000, // 2 minute
      max: 50, // 50 API calls per 2 mins
      message: "<h2>Slow down your requests, privacy is a marathon, not a race!</2>",
      headers: false //hide rate limit values in response headers
    }))
    this.app.use(morgan(LOG_FORMAT, { stream }));
    this.app.use(hpp());
    this.app.use(helmet());
    this.app.use(compression());
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));
    this.app.use(cookieParser());
    this.app.use(express.static('src'));

    //body-parse
    this.app.use(bodyParser.json({ limit: '25mb', type: 'application/json' }));

    this.app.use(xss());
  }

  private initializeRoutes(controllers: Function[]) {
    useExpressServer(this.app, {
      cors: {
        origin: ORIGIN,
        credentials: CREDENTIALS,
      },
      controllers: controllers,
      defaultErrorHandler: false,
    });
  }

  private initializeSwagger(controllers: Function[]) {
    const schemas = validationMetadatasToSchemas({
      classTransformerMetadataStorage: defaultMetadataStorage,
      refPointerPrefix: '#/components/schemas/',
    });

    const routingControllersOptions = {
      controllers: controllers,
    };

    const storage = getMetadataArgsStorage();
    const spec = routingControllersToSpec(storage, routingControllersOptions, {
      components: {
        schemas,
        securitySchemes: {
          basicAuth: {
            scheme: 'basic',
            type: 'http',
          },
        },
      },
      info: {
        description: 'Generated with `routing-controllers-openapi`',
        title: 'Daleel Services Api',
        version: '1.0.0',
      },
    });

    this.app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(spec));
  }

  private initializeErrorHandling() {
    this.app.use(errorMiddleware);
  }

  public initializeFirebaseAdmin() {
    var serviceAccount = require('../firebase-account-key.json');
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });

    utils.setFirebaseInstance(admin);
  }

  public async initializeCron() {
    // await new Promise(resolve => setInterval(() => {
    //   let indexController = new IndexController()
    //   resolve(
    //     indexController.setPushNotifications()
    //   )
    // }, 2000));
    // const job = cron.schedule('*/2 * * * * *', () => {
    //   let indexController = new IndexController();
    //   indexController.setPushNotifications()
    // });
    // job.start();
  }
}

export default App;
