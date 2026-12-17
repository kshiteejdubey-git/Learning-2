import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomUUID, timingSafeEqual } from 'crypto';

export interface RazorpayOrderCreated {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
}

@Injectable()
export class RazorpayService {
  private readonly keyId: string;
  private readonly keySecret: string;
  private readonly webhookSecret: string;

  constructor(private readonly configService: ConfigService) {
    this.keyId = this.configService.get<string>('RAZORPAY_KEY_ID', '');
    this.keySecret = this.configService.get<string>('RAZORPAY_KEY_SECRET', '');
    this.webhookSecret = this.configService.get<string>('RAZORPAY_WEBHOOK_SECRET', '');
  }

  async createOrder(
    amountPaise: number,
    currency: string,
    receipt: string,
  ): Promise<RazorpayOrderCreated> {
    if (this.keyId && this.keySecret) {
      const auth = Buffer.from(`${this.keyId}:${this.keySecret}`).toString('base64');
      const res = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ amount: amountPaise, currency, receipt }),
      });
      if (res.ok) {
        return (await res.json()) as RazorpayOrderCreated;
      }
    }

    return {
      id: `order_rzp_${randomUUID().replace(/-/g, '').slice(0, 14)}`,
      amount: amountPaise,
      currency,
      receipt,
    };
  }

  verifyCheckoutSignature(
    razorpayOrderId: string,
    razorpayPaymentId: string,
    signature: string,
  ): boolean {
    if (!this.keySecret) return false;
    const expected = createHmac('sha256', this.keySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');
    return this.safeCompareHex(expected, signature);
  }

  verifyWebhookSignature(rawPayload: string, signature: string): boolean {
    if (!this.webhookSecret || !signature) return false;
    const expected = createHmac('sha256', this.webhookSecret).update(rawPayload).digest('hex');
    return this.safeCompareHex(expected, signature);
  }

  private safeCompareHex(a: string, b: string): boolean {
    const bufA = Buffer.from(a, 'utf8');
    const bufB = Buffer.from(b, 'utf8');
    if (bufA.length !== bufB.length) return false;
    return timingSafeEqual(bufA, bufB);
  }
}

