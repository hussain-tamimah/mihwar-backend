import App from '@/app';
import { AuthController } from '@controllers/auth.controller';
import { IndexController } from '@controllers/index.controller';
import { EmployeeController } from '@controllers/employee.controller';
import { AbsenceController } from '@controllers/absence.controller';
import { NotificationController } from '@controllers/notification.controller';
import { VacationsController } from '@controllers/vacation.controller';
import validateEnv from '@utils/validateEnv';
import { UploadController } from './controllers/upload.controller';
import { SettingsController } from './controllers/settings.controller';

validateEnv();

const app = new App([
    AuthController,
    IndexController,
    EmployeeController,
    AbsenceController,
    NotificationController,
    VacationsController,
    UploadController,
    SettingsController,
]);

app.listen();
