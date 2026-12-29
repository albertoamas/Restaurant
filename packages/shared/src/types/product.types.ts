export interface CategoryDto {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

export interface OptionItemDto {
  id: string;
  name: string;
  /** Lo que suma al precio del producto; 0 si no cambia. */
  extraPrice: number;
  /** Apagada ("se acabó"): no se ofrece al vender. */
  isActive: boolean;
}

/** Lista de la que se elige al vender: "Sabores", "Salsas", "Extras". */
export interface OptionGroupDto {
  id: string;
  name: string;
  options: OptionItemDto[];
}

export interface SaveOptionGroupRequest {
  name: string;
  /** La lista entera, en su orden; sin `id` las nuevas. */
  options: { id?: string; name: string; extraPrice?: number; isActive?: boolean }[];
}

/**
 * Qué se elige de una lista al vender el producto. Obligatorio: exactamente `choose`, y se puede
 * repetir. Opcional: hasta `choose` (`null`, sin tope), sin repetir.
 */
export interface ProductOptionGroupDto {
  groupId: string;
  required: boolean;
  choose: number | null;
}

export interface ProductDto {
  id: string;
  categoryId: string;
  categoryName?: string;
  name: string;
  price: number;
  imageUrl: string | null;
  isActive: boolean;
  optionGroups?: ProductOptionGroupDto[];
}

export interface CreateProductRequest {
  categoryId: string;
  name: string;
  price: number;
  imageUrl?: string;
  optionGroups?: ProductOptionGroupDto[];
}

export interface UpdateProductRequest {
  categoryId?: string;
  name?: string;
  price?: number;
  imageUrl?: string | null;
  /** Sin el campo, no cambia. */
  optionGroups?: ProductOptionGroupDto[];
}

export interface CreateCategoryRequest {
  name: string;
  sortOrder?: number;
}

export interface UpdateCategoryRequest {
  name?: string;
  sortOrder?: number;
}
