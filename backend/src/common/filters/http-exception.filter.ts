import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Response } from 'express';

const UNEXPECTED = 'Ocurrió un error inesperado. Intenta de nuevo.';

/** Mensajes que pone Nest o Express, no un caso de uso. Llegan a la pantalla, así que van en español. */
const FRAMEWORK_MESSAGES: [RegExp, string][] = [
  [/^Unauthorized$/, 'Tu sesión venció. Vuelve a entrar.'],
  [/^ThrottlerException/, 'Demasiadas peticiones seguidas. Espera un minuto e intenta de nuevo.'],
  [/^Validation failed/, 'El enlace o el dato enviado no es válido'],
  [/^Cannot (GET|POST|PATCH|PUT|DELETE|HEAD) /, 'La dirección solicitada no existe'],
  [/^File too large$/, 'El archivo es demasiado grande'],
];

const translate = (message: string) => FRAMEWORK_MESSAGES.find(([re]) => re.test(message))?.[1] ?? message;

/** Los errores de Express (JSON mal formado, cuerpo muy grande) no son HttpException pero traen su código 4xx. */
function clientStatus(exception: unknown): number | null {
  const status = (exception as { status?: unknown } | null)?.status;
  return typeof status === 'number' && status >= 400 && status < 500 ? status : null;
}

/**
 * Única forma de error de la API: `{ statusCode, message, error, timestamp }`. Atrapa todo: lo que
 * no es HttpException responde 500 con un mensaje genérico y el error real queda en el log.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const { statusCode, message, error } = this.describe(exception);

    // El archivo o la respuesta ya empezó a salir: escribir otra vez rompería la conexión.
    if (response.headersSent) return;
    response.status(statusCode).json({ statusCode, message, error, timestamp: new Date().toISOString() });
  }

  private describe(exception: unknown): { statusCode: number; message: unknown; error: string } {
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const body = exception.getResponse();
      const fields = typeof body === 'object' ? (body as Record<string, unknown>) : {};
      const message = typeof body === 'string' ? body : fields.message ?? exception.message;
      return {
        statusCode,
        message: typeof message === 'string' ? translate(message) : message,
        error: (fields.error as string | undefined) ?? HttpStatus[statusCode],
      };
    }

    const status = clientStatus(exception);
    if (status) {
      return {
        statusCode: status,
        message: status === 413 ? 'Lo que enviaste es demasiado grande' : 'La petición no es válida',
        error: HttpStatus[status],
      };
    }

    this.logger.error(exception instanceof Error ? exception.stack ?? exception.message : String(exception));
    return { statusCode: 500, message: UNEXPECTED, error: HttpStatus[500] };
  }
}
