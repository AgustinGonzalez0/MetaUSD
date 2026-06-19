import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { MortgageController } from './mortgage.controller';
import { MortgageService } from './mortgage.service';

@Module({
  imports: [AuditModule],
  controllers: [MortgageController],
  providers: [MortgageService],
  exports: [MortgageService]
})
export class MortgageModule {}
