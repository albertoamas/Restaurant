import { v4 as uuidv4 } from 'uuid';

/** Obligatorio: exactamente `choose`. Opcional: hasta `choose`, o sin tope si es null. */
export interface ProductOptionLink {
  groupId: string;
  required: boolean;
  choose: number | null;
}

export interface ProductProps {
  id: string;
  tenantId: string;
  categoryId: string;
  name: string;
  price: number;
  imageUrl: string | null;
  isActive: boolean;
  createdAt: Date;
  optionGroups?: ProductOptionLink[];
}

export class Product {
  readonly id: string;
  readonly tenantId: string;
  categoryId: string;
  name: string;
  price: number;
  imageUrl: string | null;
  isActive: boolean;
  readonly createdAt: Date;
  optionGroups: ProductOptionLink[];

  private constructor(props: ProductProps) {
    this.id = props.id;
    this.tenantId = props.tenantId;
    this.categoryId = props.categoryId;
    this.name = props.name;
    this.price = props.price;
    this.imageUrl = props.imageUrl;
    this.isActive = props.isActive;
    this.createdAt = props.createdAt;
    this.optionGroups = props.optionGroups ?? [];
  }

  static create(props: {
    tenantId: string;
    categoryId: string;
    name: string;
    price: number;
    imageUrl?: string | null;
    optionGroups?: ProductOptionLink[];
  }): Product {
    return new Product({
      id: uuidv4(),
      tenantId: props.tenantId,
      categoryId: props.categoryId,
      name: props.name,
      price: props.price,
      imageUrl: props.imageUrl ?? null,
      isActive: true,
      createdAt: new Date(),
      optionGroups: props.optionGroups,
    });
  }

  static reconstitute(props: ProductProps): Product {
    return new Product(props);
  }

  update(props: {
    categoryId?: string;
    name?: string;
    price?: number;
    imageUrl?: string | null | undefined;
    optionGroups?: ProductOptionLink[];
  }): void {
    if (props.categoryId !== undefined) this.categoryId = props.categoryId;
    if (props.name !== undefined) this.name = props.name;
    if (props.price !== undefined) this.price = props.price;
    if (props.imageUrl !== undefined) this.imageUrl = props.imageUrl ?? null;
    if (props.optionGroups !== undefined) this.optionGroups = props.optionGroups;
  }
}
