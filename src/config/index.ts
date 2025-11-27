import { config } from 'dotenv';
config({ path: `.env.${process.env.NODE_ENV || 'development'}.local` });

export const CREDENTIALS = process.env.CREDENTIALS === 'true';
export const {
  NODE_ENV,
  PORT,
  SECRET_KEY,
  LOG_FORMAT,
  LOG_DIR,
  ORIGIN,
  ORACLE_CLIENT_PATH,
  ORA_USER,
  ORA_PASSWORD,
  ORACE_URL_STRING,
  CRON_TIME,
  BASE_URL,
} = process.env;
