/**
 * SMS provider abstraction.
 *
 * To plug a real provider (e.g. Kavenegar), implement `SmsProvider` and
 * export it from `getSmsProvider()` based on an env var like SMS_PROVIDER:
 *
 *   // kavenegar.ts
 *   export class KavenegarProvider implements SmsProvider { ... }
 *
 * Then in .env: SMS_PROVIDER=kavenegar, KAVENEGAR_API_KEY=...
 */

export interface SmsProvider {
  send(phone: string, message: string): Promise<void>;
}

/** Dev/console provider: logs the SMS to the server console instead of sending. */
class ConsoleSmsProvider implements SmsProvider {
  async send(phone: string, message: string): Promise<void> {
    console.log(`[SMS] to ${phone}: ${message}`);
  }
}

export function getSmsProvider(): SmsProvider {
  // Placeholder switch — add real providers here later.
  return new ConsoleSmsProvider();
}
