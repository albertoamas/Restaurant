import { mock } from 'jest-mock-extended';
import { HasActiveRaffleUseCase } from './has-active-raffle.use-case';
import { RaffleRepositoryPort } from '../../domain/ports/raffle-repository.port';

describe('HasActiveRaffleUseCase', () => {
  it('dice si el negocio tiene un sorteo activo, sin devolver datos del sorteo', async () => {
    const repo = mock<RaffleRepositoryPort>();
    repo.hasActiveRaffle.mockResolvedValue(true);

    await expect(new HasActiveRaffleUseCase(repo).execute('tenant-1')).resolves.toEqual({ active: true });
    expect(repo.hasActiveRaffle).toHaveBeenCalledWith('tenant-1');
  });
});
