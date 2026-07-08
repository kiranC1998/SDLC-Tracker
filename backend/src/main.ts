import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  app.setGlobalPrefix('api');
  await app.listen(process.env.PORT || 4000);
  // eslint-disable-next-line no-console
  console.log(`Sprint Tracker API running on :${process.env.PORT || 4000}/api`);
}
bootstrap();
