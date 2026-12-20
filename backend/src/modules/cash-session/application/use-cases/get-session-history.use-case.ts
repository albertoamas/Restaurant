import { Inject, Injectable } from '@nestjs/common';
import { CashSession } from '../../domain/entities/cash-session.entity';
import { CashSessionRepositoryPort } from '../../domain/ports/cash-session-repository.port';

export type ClosedSessionView = CashSession & { openedByName: string; closedByName: string | null };

/** Cierres de caja de una sucursal, por páginas, con el nombre de quién abrió y quién cerró. */
@Injectable()
export class GetSessionHistoryUseCase {
  constructor(
    @Inject('CashSessionRepositoryPort')
    private readonly repo: CashSessionRepositoryPort,
  ) {}

  async execute(
    tenantId: string,
    branchId: string,
    limit = 20,
    offset = 0,
  ): Promise<{ items: ClosedSessionView[]; total: number }> {
    const page = await this.repo.findClosedPage(tenantId, branchId, limit, offset);
    const names = await this.repo.userNames(
      tenantId,
      page.items.flatMap((s) => (s.closedBy ? [s.openedBy, s.closedBy] : [s.openedBy])),
    );
    const items = page.items.map((s) =>
      Object.assign(s, {
        openedByName: names.get(s.openedBy) ?? '-',
        closedByName: s.closedBy ? (names.get(s.closedBy) ?? '-') : null,
      }),
    );
    return { items, total: page.total };
  }
}
