import { Inject, Injectable } from '@nestjs/common';
import { RAFFLE_REPOSITORY_PORT, RaffleRepositoryPort } from '../../domain/ports/raffle-repository.port';

/**
 * Si hay un sorteo activo. Lo lee también el cajero, que no ve los sorteos: solo sabe que existe
 * uno, para que el cobro le recuerde anotar al cliente.
 */
@Injectable()
export class HasActiveRaffleUseCase {
  constructor(
    @Inject(RAFFLE_REPOSITORY_PORT)
    private readonly repo: RaffleRepositoryPort,
  ) {}

  async execute(tenantId: string): Promise<{ active: boolean }> {
    return { active: await this.repo.hasActiveRaffle(tenantId) };
  }
}
