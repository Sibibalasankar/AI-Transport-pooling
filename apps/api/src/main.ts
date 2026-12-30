import 'reflect-metadata';
import helmet from 'helmet';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  const allowedOrigins = config.getOrThrow<string[]>('CORS_ORIGINS');
  const trustedProxyAddresses = config.getOrThrow<string[]>(
    'TRUSTED_PROXY_ADDRESSES',
  );

  app.use(helmet());
  app.getHttpAdapter().getInstance().set('trust proxy', trustedProxyAddresses);
  app.setGlobalPrefix('api/v1');
  app.enableCors({
    origin: allowedOrigins,
    methods: ['GET', 'HEAD', 'OPTIONS', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: [
      'Accept',
      'Content-Type',
      'Authorization',
      'Idempotency-Key',
    ],
  });
  app.enableShutdownHooks();

  const openApiConfig = new DocumentBuilder()
    .setTitle('Farmer Transport Pooling API')
    .setDescription('Versioned API for the Farmer Transport Pooling platform.')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  const openApiDocument = SwaggerModule.createDocument(app, openApiConfig);
  SwaggerModule.setup('docs', app, openApiDocument, {
    jsonDocumentUrl: 'docs/openapi.json',
  });

  await app.listen(
    config.getOrThrow<number>('API_PORT'),
    config.getOrThrow<string>('API_HOST'),
  );
}

void bootstrap().catch((error: unknown) => {
  const message =
    error instanceof Error ? error.message : 'Unexpected startup failure';
  console.error(`API bootstrap failed: ${message}`);
  process.exitCode = 1;
});
