import { v4 as uuidv4 } from 'uuid';

export interface OptionItem {
  id: string;
  name: string;
  /** Lo que suma al precio del producto. */
  extraPrice: number;
  /** Apagada ("se acabó"): no se ofrece al vender. */
  isActive: boolean;
}

/** Lista de la que se elige al vender un producto, por ejemplo "Sabores". */
export class OptionGroup {
  private constructor(
    readonly id: string,
    readonly tenantId: string,
    public name: string,
    /** En el orden en que se muestran. */
    public options: OptionItem[],
  ) {}

  static create(tenantId: string, name: string, options: { name: string; extraPrice?: number; isActive?: boolean }[]): OptionGroup {
    const group = new OptionGroup(uuidv4(), tenantId, name, []);
    group.replaceOptions(options);
    return group;
  }

  static reconstitute(props: { id: string; tenantId: string; name: string; options: OptionItem[] }): OptionGroup {
    return new OptionGroup(props.id, props.tenantId, props.name, props.options);
  }

  /** Deja la lista como llega. Un `id` que ya no existe (otro equipo la borró) entra como nueva. */
  replaceOptions(options: { id?: string; name: string; extraPrice?: number; isActive?: boolean }[]): void {
    const known = new Set(this.options.map((o) => o.id));
    this.options = options.map((o) => ({
      id: o.id && known.has(o.id) ? o.id : uuidv4(),
      name: o.name,
      extraPrice: Math.round((o.extraPrice ?? 0) * 100) / 100,
      isActive: o.isActive ?? true,
    }));
  }

  /** El primer nombre repetido, sin distinguir mayúsculas. */
  static repeatedName(options: { name: string }[]): string | null {
    const seen = new Set<string>();
    for (const { name } of options) {
      const key = name.toLocaleLowerCase('es');
      if (seen.has(key)) return name;
      seen.add(key);
    }
    return null;
  }
}
