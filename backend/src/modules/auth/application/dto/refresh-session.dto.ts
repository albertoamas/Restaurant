import { IsBoolean } from 'class-validator';
import { RefreshSessionRequest } from '@pos/shared';

export class RefreshSessionDto implements RefreshSessionRequest {
  @IsBoolean()
  remember: boolean;
}
