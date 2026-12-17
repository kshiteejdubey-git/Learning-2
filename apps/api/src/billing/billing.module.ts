import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BillingController } from './billing.controller';
import { BillingService } from './services/billing.service';
import { RazorpayService } from './services/razorpay.service';

@Module({
  imports: [AuthModule],
  controllers: [BillingController],
  providers: [BillingService, RazorpayService],
  exports: [BillingService, RazorpayService],
})
export class BillingModule {}

