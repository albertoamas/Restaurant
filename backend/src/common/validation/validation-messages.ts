import { BadRequestException, ValidationError } from '@nestjs/common';

/** Nombre de cada campo como lo ve el usuario. Lo que falte sale como "Un dato del formulario". */
const FIELD_LABELS: Record<string, string> = {
  address: 'La dirección',
  amount: 'El monto',
  branchId: 'La sucursal',
  businessAddress: 'La dirección del negocio',
  businessName: 'El nombre del negocio',
  businessPhone: 'El teléfono del negocio',
  categories: 'Las categorías',
  categoryId: 'La categoría',
  choose: 'Cuántas se eligen',
  extraPrice: 'El precio extra',
  categoryIds: 'Las categorías',
  closingAmount: 'El efectivo contado',
  currentPassword: 'La contraseña actual',
  customerId: 'El cliente',
  description: 'La descripción',
  email: 'El correo',
  expenseDate: 'La fecha del gasto',
  items: 'La lista de productos',
  method: 'El método de pago',
  name: 'El nombre',
  newPassword: 'La contraseña nueva',
  notes: 'La nota',
  optionGroups: 'Las opciones',
  options: 'Las opciones',
  openingAmount: 'El efectivo inicial',
  password: 'La contraseña',
  paymentMethod: 'El método de pago',
  payments: 'Los pagos',
  phone: 'El teléfono',
  price: 'El precio',
  productId: 'El producto',
  quantity: 'La cantidad',
  reason: 'El motivo',
  status: 'El estado',
  ticketNumber: 'El número de ticket',
  type: 'El tipo',
  unitPrice: 'El precio unitario',
};

const label = (property: string) => FIELD_LABELS[property] ?? 'Un dato del formulario';

/** Último número del mensaje original ("must not be less than 1"): class-validator no lo da aparte. */
const limitOf = (message: string) => message.match(/(-?\d+(?:\.\d+)?)(?!.*\d)/)?.[1] ?? '';

const TEXT: Record<string, (field: string, limit: string) => string> = {
  min:           (f, n) => `${f}: el mínimo es ${n}`,
  max:           (f, n) => `${f}: el máximo es ${n}`,
  isPositive:    (f) => `${f}: debe ser mayor que 0`,
  minLength:     (f, n) => `${f}: escribe al menos ${n} caracteres`,
  maxLength:     (f, n) => `${f}: usa ${n} caracteres como máximo`,
  arrayMinSize:  (f, n) => `${f}: agrega al menos ${n}`,
  arrayMaxSize:  (f, n) => `${f}: el máximo es ${n}`,
  arrayUnique:   (f) => `${f}: hay elementos repetidos`,
  isInt:         (f) => `${f}: debe ser un número entero`,
  isNumber:      (f) => `${f}: debe ser un número`,
  isEmail:       (f) => `${f}: no es un correo válido`,
  isDateString:  (f) => `${f}: no es una fecha válida`,
  whitelistValidation: () => 'La aplicación envió un dato que el servidor no reconoce. Actualízala e intenta de nuevo.',
};

/** Los mensajes escritos a mano en un DTO (`message:`) se respetan; los de fábrica empiezan con el campo. */
const isDefault = (property: string, message: string) =>
  message.startsWith(`${property} `) || message.startsWith(`each value in ${property} `)
  || message.startsWith(`property ${property} `) || message.startsWith('nested property ');

function messagesOf(error: ValidationError): string[] {
  const own = Object.entries(error.constraints ?? {}).map(([rule, original]) => {
    if (!isDefault(error.property, original)) return original;
    return TEXT[rule]?.(label(error.property), limitOf(original)) ?? `${label(error.property)}: el valor no es válido`;
  });
  return [...own, ...(error.children ?? []).flatMap(messagesOf)];
}

/** `exceptionFactory` del ValidationPipe: el 400 llega a la pantalla tal cual, así que va en español. */
export function validationException(errors: ValidationError[]): BadRequestException {
  return new BadRequestException([...new Set(errors.flatMap(messagesOf))]);
}
