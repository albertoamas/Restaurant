import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { validationException } from './common/validation/validation-messages';

/**
 * Lo que define cómo responde la API: proxy, prefijo, validación y forma de los errores. Lo comparten
 * `main.ts` y las pruebas de integración, para que se pruebe la misma configuración de producción.
 */
export function configureApp(app: NestExpressApplication): void {
  // nginx is the only proxy hop in front of the API. Trusting exactly one hop
  // makes req.ip (and therefore Nest throttling) resolve to the forwarded client
  // address instead of grouping every user under the nginx container address.
  app.set('trust proxy', 1);
  app.setGlobalPrefix('api/v1');
  // Consistent error shape, Spanish messages, no stack trace leaks
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: validationException,
    }),
  );
}
